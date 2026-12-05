import { applyBotResult, applyResult } from "./ratings.ts";
import { randomInt } from "node:crypto";
import { recordMatch } from "./stats.ts";
import { Room, ServerError, type Client } from "@colyseus/core";
import { CONTENT_VERSION, MATCH_RULES, STARTER_DECKS, TICK_MS, TICK_RATE, type Slot, type TempoPreset } from "@warline/content";
import {
  SIMULATION_VERSION,
  createMatch,
  forfeit,
  privateView,
  publicView,
  setReady,
  step,
  submitCommand,
  type Match,
  type PublicView,
} from "@warline/simulation";
import {
  ClientMsg,
  DeployCardSchema,
  JoinOptionsSchema,
  PingSchema,
  PROTOCOL_VERSION,
  STALE_COMMAND_TICKS,
  ServerMsg,
  type AckMsg,
  type HelloMsg,
  type JoinOptions,
} from "@warline/protocol";
import { EntitySchema, MatchStateSchema, PlayerSchema, StructureSchema } from "./state.ts";
import { BotCommander, type BotLevel } from "./bot.ts";
import { TickMetrics, globalRoomMetrics } from "./metrics.ts";

interface Seat {
  slot: Slot;
  sessionId: string | null;
  name: string;
  /** Anonymous per-device id from the client (telemetry only). */
  playerId?: string;
  deck: string[];
  isBot: boolean;
  connected: boolean;
  /** Token bucket for command rate limiting. */
  tokens: number;
  /** Recent acks, replayed on reconnect so pending client commands always resolve. */
  recentAcks: AckMsg[];
}

const MAX_CATCHUP_TICKS = 4;
const COMMAND_RATE_PER_SEC = 10;
const COMMAND_BURST = 10;

/**
 * Server-side configuration hooks (tests / dev only). NEVER read from client-supplied
 * create/join options: clients could otherwise choose seeds or timings.
 */
export interface RoomHooks {
  seed?: number;
  reconnectSeconds?: number;
  regulationTicks?: number;
  overtimeTicks?: number;
  botReactionTicks?: number;
  /** Seconds the room lingers after a result before disconnecting clients and disposing. */
  resultLingerSeconds?: number;
}

export class WarlineRoom extends Room<{ state: MatchStateSchema }> {
  override maxMessagesPerSecond = 60;
  override state = new MatchStateSchema();

  mode: "private" | "bot" = "private";
  seed = 0;
  seats: [Seat | null, Seat | null] = [null, null];
  match: Match | null = null;
  bot: BotCommander | null = null;
  botLevel: BotLevel = "normal";
  tempo: TempoPreset = "standard";
  accumulator = 0;
  reconnectSeconds: number = MATCH_RULES.reconnectGraceSeconds;
  timing: { regulationTicks?: number; overtimeTicks?: number } | undefined;
  metrics = new TickMetrics(TICK_MS);
  private lastPrivateKey: [string, string] = ["", ""];
  private teardownScheduled = false;
  private teardownTimer: { clear(): void } | null = null;
  private sessionSlot = new Map<string, Slot>();

  /** Overridden by a server-defined subclass in tests (see app.ts). */
  protected hooks: RoomHooks = {};

  override onCreate(options: unknown) {
    // Short, shareable join code (owner request): 5 chars, no look-alikes (0/O, 1/I/L).
    this.roomId = allocateRoomCode();
    // Only `mode` is taken from the creating client; everything else is server-owned.
    this.mode = (options as { mode?: unknown } | undefined)?.mode === "bot" ? "bot" : "private";
    const lvl = (options as { botLevel?: unknown } | undefined)?.botLevel;
    if (lvl === "easy" || lvl === "normal" || lvl === "hard") this.botLevel = lvl;
    const tp = (options as { tempo?: unknown } | undefined)?.tempo;
    if (tp === "fast_units" || tp === "fast_supply") this.tempo = tp;
    const h = this.hooks;
    this.seed = Number.isInteger(h.seed) ? (h.seed as number) : (Math.random() * 2 ** 31) | 0;
    if (typeof h.reconnectSeconds === "number" && h.reconnectSeconds > 0) this.reconnectSeconds = h.reconnectSeconds;
    const timing: { regulationTicks?: number; overtimeTicks?: number } = {};
    if (typeof h.regulationTicks === "number" && h.regulationTicks > 0) timing.regulationTicks = h.regulationTicks;
    if (typeof h.overtimeTicks === "number" && h.overtimeTicks > 0) timing.overtimeTicks = h.overtimeTicks;
    this.timing = Object.keys(timing).length ? timing : undefined;
    this.maxClients = this.mode === "bot" ? 1 : 2;
    this.state.mode = this.mode;
    this.state.phase = "waiting";
    this.state.winner = 255;
    this.state.resultId = "";
    this.state.resultReason = "";
    this.state.matchNumber = 1;
    this.state.tick = 0;
    this.state.phaseRemainingTicks = 0;
    void this.setPrivate(true); // joined by room code only
    globalRoomMetrics.set(this.roomId, () => this.metrics.snapshot());

    this.onMessage(ClientMsg.ready, (client) => this.handleReady(client));
    this.onMessage(ClientMsg.deploy, (client, raw: unknown) => this.handleDeploy(client, raw));
    this.onMessage(ClientMsg.leaveMatch, (client) => this.handleLeaveMatch(client));
    this.onMessage(ClientMsg.rematch, (client) => this.handleRematch(client));
    this.onMessage(ClientMsg.ping, (client, raw: unknown) => {
      const p = PingSchema.safeParse(raw);
      if (p.success) client.send(ServerMsg.pong, { t: p.data.t, tick: this.state.tick });
    });
    this.onMessage("*", (client, type) => {
      client.send(ServerMsg.error, { code: "unknown_message", message: String(type).slice(0, 32) });
    });

    this.setPatchRate(TICK_MS);
    this.setSimulationInterval((dt) => this.onFrame(dt), TICK_MS);
  }

  override onAuth(_client: Client, options: unknown) {
    const parsed = JoinOptionsSchema.safeParse(options);
    if (!parsed.success) {
      const versionIssue = parsed.error.issues.some((i) => i.path[0] === "protocolVersion");
      throw new ServerError(versionIssue ? 426 : 400, versionIssue ? `protocol_mismatch: server=${PROTOCOL_VERSION}` : "invalid_join_options");
    }
    if (parsed.data.mode !== this.mode) throw new ServerError(400, "mode_mismatch");
    if (this.match && this.match.phase !== "waiting") throw new ServerError(409, "match_in_progress");
    return parsed.data;
  }

  override onJoin(client: Client, _options: unknown, auth: JoinOptions) {
    const slot: Slot = this.seats[0] === null ? 0 : 1;
    const deck = auth.deck ?? (slot === 0 ? [...STARTER_DECKS.combinedArms] : [...STARTER_DECKS.counterTempo]);
    this.seats[slot] = { slot, sessionId: client.sessionId, name: auth.name ?? `Commander ${slot + 1}`, playerId: auth.playerId, deck, isBot: false, connected: true, tokens: COMMAND_BURST, recentAcks: [] };
    this.sessionSlot.set(client.sessionId, slot);
    this.syncPlayer(slot);

    if (this.mode === "bot") {
      this.seats[1] = { slot: 1, sessionId: null, name: `Training Bot (${this.botLevel[0]!.toUpperCase()}${this.botLevel.slice(1)})`, deck: [...STARTER_DECKS.counterTempo], isBot: true, connected: true, tokens: 0, recentAcks: [] };
      this.syncPlayer(1);
    }
    if (this.seats[0] && this.seats[1]) this.startMatchShell();
    this.sendHello(client, slot);
    this.sendPrivate(slot, true);
  }

  private startMatchShell() {
    if (this.match) return;
    this.state.structures.clear();
    this.match = createMatch({
      // Unique per match in this room, so rematch result ids never collide.
      matchId: `${this.roomId}-${this.state.matchNumber ?? 1}`,
      seed: this.seed,
      decks: [this.seats[0]!.deck, this.seats[1]!.deck],
      ...(this.timing ? { timing: this.timing } : {}),
      tempo: this.tempo,
    });
    for (const st of this.match.structures) {
      this.state.structures.set(st.id, new StructureSchema({ id: st.id, owner: st.owner, kind: st.kind, hp: st.hp, maxHp: st.maxHp, shotTick: 0, aimX: 0, aimZ: 0 }));
    }
    if (this.mode === "bot") {
      this.bot = new BotCommander(1, this.seed, this.hooks.botReactionTicks ?? 30, this.hooks.botReactionTicks ? "normal" : this.botLevel);
      setReady(this.match, 1);
      this.syncPlayer(1);
    }
    void this.lock();
  }

  private sendHello(client: Client, slot: Slot) {
    const hello: HelloMsg = {
      protocolVersion: PROTOCOL_VERSION,
      contentVersion: CONTENT_VERSION,
      simulationVersion: SIMULATION_VERSION,
      slot,
      mode: this.mode,
      roomId: this.roomId,
      tickRate: TICK_RATE,
    };
    client.send(ServerMsg.hello, hello);
  }

  private clientForSlot(slot: Slot): Client | undefined {
    const sid = this.seats[slot]?.sessionId;
    return sid ? this.clients.find((c) => c.sessionId === sid) : undefined;
  }

  private slotOf(client: Client): Slot | undefined {
    return this.sessionSlot.get(client.sessionId);
  }

  private handleReady(client: Client) {
    const slot = this.slotOf(client);
    if (slot === undefined || !this.match) return;
    setReady(this.match, slot);
    this.syncPlayer(slot);
  }

  private sendAck(slot: Slot, ack: AckMsg) {
    const seat = this.seats[slot];
    if (!seat || seat.isBot) return;
    seat.recentAcks.push(ack);
    if (seat.recentAcks.length > 32) seat.recentAcks.shift();
    // If the seat is disconnected the ack is kept and replayed on reconnect.
    this.clientForSlot(slot)?.send(ServerMsg.ack, ack);
  }

  private handleDeploy(client: Client, raw: unknown) {
    const slot = this.slotOf(client);
    if (slot === undefined) return;
    const seat = this.seats[slot]!;
    const commandId = typeof (raw as { commandId?: unknown })?.commandId === "string" ? String((raw as { commandId: string }).commandId).slice(0, 64) : "";
    const tick = this.state.tick;
    // Rate limit applies to every deploy message, valid or not.
    if (seat.tokens < 1) return this.sendAck(slot, { commandId, status: "rejected", reason: "rate_limited", tick });
    seat.tokens -= 1;
    const parsed = DeployCardSchema.safeParse(raw);
    if (!parsed.success) {
      const coordIssue = parsed.error.issues.every((i) => i.path[0] === "x" || i.path[0] === "z");
      return this.sendAck(slot, { commandId, status: "rejected", reason: coordIssue ? "invalid_coordinates" : "malformed", tick });
    }
    if (!this.match) return this.sendAck(slot, { commandId, status: "rejected", reason: "phase", tick });
    const { commandId: id, cardId, x, z, seenTick } = parsed.data;
    // Input queued by the transport during an outage must not land seconds later.
    if (seenTick !== undefined && (seenTick > tick || tick - seenTick > STALE_COMMAND_TICKS)) {
      return this.sendAck(slot, { commandId: id, status: "rejected", reason: "stale", tick });
    }
    submitCommand(this.match, slot, { type: "deploy", commandId: id, cardId, x, z });
  }

  /** Rematch in the same room with the same seats and decks; new server seed. Both humans must agree. */
  private handleRematch(client: Client) {
    const slot = this.slotOf(client);
    if (slot === undefined || !this.match || this.match.phase !== "ended") return;
    const seat = this.seats[slot]!;
    const ps = this.state.players.get(String(slot));
    if (ps) ps.rematch = true;
    (seat as Seat & { rematch?: boolean }).rematch = true;
    const allAgree = this.seats.every((s) => s && (s.isBot || ((s as Seat & { rematch?: boolean }).rematch && s.connected)));
    if (!allAgree) return;
    this.teardownTimer?.clear();
    this.teardownTimer = null;
    this.teardownScheduled = false;
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    this.match = null;
    this.state.entities.clear();
    this.state.structures.clear();
    this.state.resultId = "";
    this.state.resultReason = "";
    this.state.winner = 255;
    this.state.matchNumber = (this.state.matchNumber ?? 1) + 1;
    this.lastPrivateKey = ["", ""];
    for (const s of this.seats) {
      if (!s) continue;
      (s as Seat & { rematch?: boolean }).rematch = false;
      s.recentAcks = [];
      const p = this.state.players.get(String(s.slot));
      if (p) {
        p.rematch = false;
        p.outpostsDestroyed = 0;
      }
    }
    this.startMatchShell();
    // Both agreed to play again: go straight to countdown.
    setReady(this.match!, 0);
    setReady(this.match!, 1);
    for (const s of [0, 1] as Slot[]) {
      this.syncPlayer(s);
      this.sendPrivate(s, true);
    }
  }

  private handleLeaveMatch(client: Client) {
    const slot = this.slotOf(client);
    if (slot === undefined) return;
    if (this.match && this.match.phase !== "ended") {
      forfeit(this.match, slot);
      this.afterStep(this.match.events);
    }
  }

  override async onDrop(client: Client) {
    const slot = this.slotOf(client);
    if (slot === undefined) return;
    const seat = this.seats[slot]!;
    seat.connected = false;
    // A pending rematch request does not survive a drop (prevents a both-waiting deadlock).
    (seat as Seat & { rematch?: boolean }).rematch = false;
    const ps = this.state.players.get(String(slot));
    if (ps) ps.rematch = false;
    this.syncPlayer(slot);
    // Clock and units continue on the server while the seat is reserved.
    try {
      const pending = this.allowReconnection(client, this.reconnectSeconds);
      // Expiry rejects the deferred; Colyseus then calls onLeave, where the forfeit rule applies.
      (pending as unknown as Promise<unknown>).catch?.(() => {});
    } catch {
      // Room is disposing (server shutdown): nothing to reserve.
    }
  }

  override onReconnect(client: Client) {
    const slot = this.slotOf(client);
    if (slot === undefined) return;
    const seat = this.seats[slot]!;
    seat.connected = true;
    this.syncPlayer(slot);
    this.sendHello(client, slot);
    this.sendPrivate(slot, true);
    for (const ack of seat.recentAcks) client.send(ServerMsg.ack, ack);
  }

  override onLeave(client: Client) {
    const slot = this.slotOf(client);
    if (slot === undefined) return;
    this.sessionSlot.delete(client.sessionId);
    const seat = this.seats[slot]!;
    seat.connected = false;
    seat.sessionId = null;
    if (!this.match || this.match.phase === "waiting") {
      // Lobby (match not started): free the seat, discard the un-started match and reopen the room.
      this.seats[slot] = null;
      this.state.players.delete(String(slot));
      if (this.match) {
        this.match = null;
        this.bot = null;
        this.state.structures.clear();
        for (const s of [0, 1] as Slot[]) {
          const seatS = this.seats[s];
          const ps = this.state.players.get(String(s));
          if (seatS && ps) ps.ready = false;
        }
        if (this.mode === "private") void this.unlock();
      }
      return;
    }
    if (this.match.phase !== "ended") {
      // Grace expired or consented leave during a match: explicit forfeit rule.
      forfeit(this.match, slot);
      this.afterStep(this.match.events);
    }
    this.syncPlayer(slot);
  }

  override onDispose() {
    globalRoomMetrics.delete(this.roomId);
    activeRoomCodes.delete(this.roomId);
  }

  private onFrame(deltaMs: number) {
    if (!this.match || (this.match.phase === "ended" && this.match.pending.length === 0)) return;
    this.accumulator += deltaMs;
    let steps = 0;
    while (this.accumulator >= TICK_MS && steps < MAX_CATCHUP_TICKS) {
      this.accumulator -= TICK_MS;
      steps++;
      this.tickOnce();
    }
    if (this.accumulator >= TICK_MS) {
      // Bounded catch-up: drop the backlog and record it (never an unbounded loop).
      const dropped = Math.floor(this.accumulator / TICK_MS);
      this.metrics.droppedTicks += dropped;
      this.accumulator -= dropped * TICK_MS;
    }
  }

  private tickOnce() {
    const m = this.match!;
    if (m.phase === "ended" && m.pending.length === 0) return;
    const t0 = performance.now();
    // Token bucket refill.
    for (const seat of this.seats) if (seat && !seat.isBot) seat.tokens = Math.min(COMMAND_BURST, seat.tokens + COMMAND_RATE_PER_SEC / TICK_RATE);
    // Bot decides on the state it can legally observe, before the step (same queue as humans).
    if (this.bot && m.phase !== "ended") {
      const cmd = this.bot.decide(publicView(m), privateView(m, this.bot.slot));
      if (cmd) submitCommand(m, this.bot.slot, { type: "deploy", commandId: cmd.commandId, cardId: cmd.cardId, x: cmd.x, z: cmd.z });
    }
    step(m);
    this.afterStep(m.events);
    this.metrics.record(performance.now() - t0);
  }

  private afterStep(events: Match["events"]) {
    const m = this.match!;
    for (const ack of m.acks) {
      const { slot, ...rest } = ack;
      this.sendAck(slot, rest);
    }
    m.acks = [];
    if (m.result && !this.teardownScheduled) {
      this.teardownScheduled = true;
      recordMatch(m, this.bot ? "bot" : "pvp", this.bot ? this.botLevel : undefined, this.seats.map((s) => (s ? { id: s.playerId, name: s.name, bot: s.isBot } : undefined)));
      void this.rate(m);
      const linger = this.hooks.resultLingerSeconds ?? 60;
      // Release timers/room shortly after the immutable result; clients keep the result screen.
      this.teardownTimer = this.clock.setTimeout(() => void this.disconnect(), linger * 1000);
    }
    this.syncState(publicView(m));
    if (events.length) this.broadcast(ServerMsg.events, { events });
    m.events = [];
    for (const s of [0, 1] as Slot[]) this.sendPrivate(s, false);
  }

  /** Update Elo and tell each human their change: PvP between two devices, or vs a fixed-rating bot. */
  private async rate(m: Match) {
    const [a, b] = this.seats;
    if (!a || !b || !m.result) return;
    if (this.bot) {
      const human = a.isBot ? b : a;
      if (!human.playerId || human.isBot) return;
      try {
        const w = m.result.winner;
        const r = await applyBotResult({ id: human.playerId, name: human.name }, this.botLevel, w === null ? null : w === human.slot);
        this.clientForSlot(human.slot)?.send(ServerMsg.rating, { before: r.before, after: r.after, delta: r.delta });
      } catch (err) {
        console.warn("[ratings] bot update failed", err);
      }
      return;
    }
    if (a.isBot || b.isBot || !a.playerId || !b.playerId) return;
    try {
      const res = await applyResult({ id: a.playerId, name: a.name }, { id: b.playerId, name: b.name }, m.result.winner ?? null);
      if (!res) return;
      res.forEach((r, slot) => this.clientForSlot(slot as Slot)?.send(ServerMsg.rating, { before: r.before, after: r.after, delta: r.delta }));
    } catch (err) {
      console.warn("[ratings] update failed", err);
    }
  }

  private sendPrivate(slot: Slot, force: boolean) {
    if (!this.match) return;
    const pv = privateView(this.match, slot);
    const key = `${pv.hand.join(",")}|${pv.next}|${pv.supply}|${pv.regenInterval}`;
    if (!force && key === this.lastPrivateKey[slot]) return;
    this.lastPrivateKey[slot] = key;
    // Targeted message to the owner only; never broadcast.
    this.clientForSlot(slot)?.send(ServerMsg.private, pv);
  }

  private syncPlayer(slot: Slot) {
    const seat = this.seats[slot];
    if (!seat) return;
    const key = String(slot);
    let p = this.state.players.get(key);
    if (!p) {
      p = new PlayerSchema({ slot, name: seat.name, connected: seat.connected, ready: false, isBot: seat.isBot, outpostsDestroyed: 0, rematch: false });
      this.state.players.set(key, p);
    }
    p.name = seat.name;
    p.connected = seat.connected;
    p.isBot = seat.isBot;
    p.ready = this.match?.players[slot].ready ?? false;
  }

  private syncState(v: PublicView) {
    const s = this.state;
    s.tick = v.tick;
    s.phase = v.phase;
    s.phaseRemainingTicks = v.phaseRemainingTicks;
    for (const p of v.players) {
      const ps = s.players.get(String(p.slot));
      if (ps) {
        ps.ready = p.ready;
        ps.outpostsDestroyed = p.outpostsDestroyed;
      }
    }
    const seen = new Set<string>();
    for (const e of v.entities) {
      const key = String(e.id);
      seen.add(key);
      let es = s.entities.get(key);
      if (!es) {
        es = new EntitySchema({ id: e.id, owner: e.owner, cardId: e.cardId, x: e.x, z: e.z, heading: e.heading, hp: e.hp, maxHp: e.maxHp, state: e.state, tx: e.tx, tz: e.tz, stateEndTick: e.stateEndTick, shotTick: e.shotTick, aimX: e.aimX, aimZ: e.aimZ });
        s.entities.set(key, es);
        continue;
      }
      es.x = e.x;
      es.z = e.z;
      es.heading = e.heading;
      es.hp = e.hp;
      es.state = e.state;
      es.stateEndTick = e.stateEndTick;
      es.shotTick = e.shotTick;
      es.aimX = e.aimX;
      es.aimZ = e.aimZ;
    }
    for (const key of [...s.entities.keys()]) if (!seen.has(key)) s.entities.delete(key);
    for (const st of v.structures) {
      const ss = s.structures.get(st.id);
      if (ss) {
        ss.hp = st.hp;
        ss.shotTick = st.shotTick;
        ss.aimX = st.aimX;
        ss.aimZ = st.aimZ;
      }
    }
    if (v.result && s.resultId !== v.result.resultId) {
      s.resultId = v.result.resultId;
      s.winner = v.result.winner === null ? 2 : v.result.winner;
      s.resultReason = v.result.reason;
    }
  }
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 5;
const activeRoomCodes = new Set<string>();
function allocateRoomCode(): string {
  for (;;) {
    let c = "";
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!activeRoomCodes.has(c)) {
      activeRoomCodes.add(c);
      return c;
    }
  }
}
