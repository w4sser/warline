import {
  ARENA,
  CARD_BALANCE,
  COVERING_FIRE,
  CONTENT_VERSION,
  HAND_SIZE,
  MATCH_RULES,
  SORTIE,
  STRUCTURE_HP,
  STRUCTURE_WEAPONS,
  UNIT_RADIUS,
  WEAPONS,
  targetClassOf,
  TICK_RATE,
  checkPlacement,
  forwardSign,
  getCard,
  laneOf,
  opponent,
  structureDefs,
  validateDeck,
  type Slot,
} from "@warline/content";
import { shuffled } from "./rng.ts";
import { combatTick, laneWaypoints, q } from "./combat.ts";
import type {
  Command,
  CommandAck,
  CommandOutcome,
  Entity,
  MatchConfig,
  MatchResult,
  Phase,
  PlayerState,
  ReplayRecord,
  SimEvent,
  Structure,
} from "./types.ts";

export const SIMULATION_VERSION = "sim-0.4.0";
/** Hard cap on processed command ids per player per match (a 4-min match at 10 cmd/s is 2400). */
export const MAX_COMMANDS_PER_MATCH = 4000;
const CHECKSUM_EVERY_TICKS = TICK_RATE; // once per second

interface Pending {
  slot: Slot;
  command: Command;
}

export interface Match {
  readonly config: MatchConfig;
  tick: number;
  phase: Phase;
  /** Tick at which current timed phase ends (countdown/regulation/overtime). */
  phaseEndTick: number;
  players: [PlayerState, PlayerState];
  entities: Map<number, Entity>;
  structures: Structure[];
  nextEntityId: number;
  result: MatchResult | null;
  pending: Pending[];
  /** Events produced during the last step (drained by caller). */
  events: SimEvent[];
  acks: CommandAck[];
  replay: ReplayRecord;
}

export function createMatch(config: MatchConfig): Match {
  if (!validateDeck(config.decks[0]) || !validateDeck(config.decks[1])) throw new Error("Invalid deck");
  if (!Number.isInteger(config.seed)) throw new Error("Seed must be an integer");
  const rng = { s: config.seed | 0 };
  const players = ([0, 1] as Slot[]).map((slot): PlayerState => {
    const order = shuffled(config.decks[slot], rng);
    return {
      slot,
      ready: false,
      supply: MATCH_RULES.supplyStart,
      regenProgress: 0,
      hand: order.slice(0, HAND_SIZE),
      queue: order.slice(HAND_SIZE),
      recentCommands: new Map(),
      outpostsDestroyed: 0,
    };
  }) as [PlayerState, PlayerState];
  const structures: Structure[] = structureDefs().map((s) => ({
    id: s.id,
    owner: s.owner,
    kind: s.kind,
    lane: s.lane,
    x: s.x,
    z: s.z,
    hp: STRUCTURE_HP[s.kind],
    maxHp: STRUCTURE_HP[s.kind],
    halfSize: s.halfSize,
    weapon: STRUCTURE_WEAPONS[s.kind],
    cooldown: 0,
    aim: null,
    shotTick: 0,
    aimX: 0,
    aimZ: 0,
  }));
  return {
    config,
    tick: 0,
    phase: "waiting",
    phaseEndTick: 0,
    players,
    entities: new Map(),
    structures,
    nextEntityId: 1,
    result: null,
    pending: [],
    events: [],
    acks: [],
    replay: {
      header: {
        simulationVersion: SIMULATION_VERSION,
        contentVersion: CONTENT_VERSION,
        matchId: config.matchId,
        seed: config.seed,
        decks: [config.decks[0].slice(), config.decks[1].slice()],
        ...(config.timing ? { timing: { ...config.timing } } : {}),
      },
      inputs: [],
      checksums: [],
    },
  };
}

/** Lobby readiness. Both ready -> countdown on the next step. Idempotent. */
export function setReady(m: Match, slot: Slot): void {
  if (m.phase !== "waiting" || m.players[slot].ready) return;
  m.players[slot].ready = true;
  m.replay.inputs.push({ tick: m.tick, slot, kind: "ready" });
}

/** Queue a command for application at the start of the next step (stable arrival order). */
export function submitCommand(m: Match, slot: Slot, command: Command): void {
  m.pending.push({ slot, command });
}

/** Immediate forfeit (e.g. reconnect grace expired or consented leave mid-match). */
export function forfeit(m: Match, slot: Slot): void {
  if (m.phase === "ended") return;
  m.replay.inputs.push({ tick: m.tick, slot, kind: "forfeit" });
  if (m.phase === "waiting") {
    // No match started: nothing to resolve; caller tears the room down.
    endMatch(m, { winner: null, reason: "draw" });
    return;
  }
  endMatch(m, { winner: opponent(slot), reason: "forfeit" });
}

/** Advance exactly one fixed tick. */
export function step(m: Match): void {
  m.events = [];
  m.acks = [];
  if (m.phase === "ended") {
    // Every submitted command gets an explicit answer, even after the result.
    for (const p of m.pending) m.acks.push({ slot: p.slot, commandId: p.command.commandId, status: "rejected", reason: "phase", tick: m.tick });
    m.pending = [];
    return;
  }
  m.tick++;

  // 1. Commands, in arrival order.
  const pending = m.pending;
  m.pending = [];
  for (const p of pending) processCommand(m, p.slot, p.command);

  // 2. Phase transitions.
  advancePhase(m);
  if (m.phase === "regulation" || m.phase === "overtime") {
    regenSupply(m);
    updateEntities(m);
    checkVictory(m);
  }

  if (m.tick % CHECKSUM_EVERY_TICKS === 0) m.replay.checksums.push({ tick: m.tick, value: checksum(m) });
}

function advancePhase(m: Match): void {
  if (m.phase === "waiting") {
    if (m.players[0].ready && m.players[1].ready) setPhase(m, "countdown", m.tick + MATCH_RULES.countdownTicks);
    return;
  }
  if (m.tick < m.phaseEndTick) return;
  if (m.phase === "countdown") setPhase(m, "regulation", m.tick + (m.config.timing?.regulationTicks ?? MATCH_RULES.regulationTicks));
  else if (m.phase === "regulation") {
    const [a, b] = [m.players[0].outpostsDestroyed, m.players[1].outpostsDestroyed];
    if (a !== b) endMatch(m, { winner: a > b ? 0 : 1, reason: "outposts" });
    else setPhase(m, "overtime", m.tick + (m.config.timing?.overtimeTicks ?? MATCH_RULES.overtimeTicks));
  } else if (m.phase === "overtime") {
    const dmg = ([0, 1] as Slot[]).map((s) => damageDealtFraction(m, s));
    if (dmg[0]! === dmg[1]!) endMatch(m, { winner: null, reason: "draw" });
    else endMatch(m, { winner: dmg[0]! > dmg[1]! ? 0 : 1, reason: "tiebreak_damage" });
  }
}

function setPhase(m: Match, phase: Phase, endTick: number): void {
  m.phase = phase;
  m.phaseEndTick = endTick;
  m.events.push({ id: `phase:${phase}:${m.tick}`, type: "phase", phase, tick: m.tick });
}

/** Fraction of the opponent's combined defensive structure HP removed by `slot`. Integer-safe compare via scaled ints. */
export function damageDealtFraction(m: Match, slot: Slot): number {
  const enemy = m.structures.filter((s) => s.owner !== slot);
  const max = enemy.reduce((a, s) => a + s.maxHp, 0);
  const lost = enemy.reduce((a, s) => a + (s.maxHp - Math.max(0, s.hp)), 0);
  return Math.round((lost / max) * 1e6);
}

function endMatch(m: Match, r: { winner: Slot | null; reason: MatchResult["reason"] }): void {
  const result: MatchResult = { resultId: `${m.config.matchId}:${m.tick}`, winner: r.winner, reason: r.reason, tick: m.tick };
  m.result = result;
  setPhase(m, "ended", m.tick);
  m.events.push({ id: `end:${m.tick}`, type: "match_end", result, tick: m.tick });
}

export function regenInterval(m: Match): number {
  if (m.phase === "overtime") return MATCH_RULES.regenIntervalFastTicks;
  if (m.phase === "regulation" && m.phaseEndTick - m.tick <= MATCH_RULES.fastRegenFromRemainingTicks) return MATCH_RULES.regenIntervalFastTicks;
  return MATCH_RULES.regenIntervalTicks;
}

function regenSupply(m: Match): void {
  const interval = regenInterval(m);
  for (const p of m.players) {
    if (p.supply >= MATCH_RULES.supplyCap) {
      p.regenProgress = 0;
      continue;
    }
    p.regenProgress++;
    if (p.regenProgress >= interval) {
      p.supply++;
      p.regenProgress = 0;
    }
  }
}

function remember(p: PlayerState, commandId: string, outcome: CommandOutcome): void {
  p.recentCommands.set(commandId, outcome);
}

function processCommand(m: Match, slot: Slot, cmd: Command): void {
  const p = m.players[slot];
  const prior = p.recentCommands.get(cmd.commandId);
  if (prior) {
    m.acks.push({ slot, commandId: cmd.commandId, status: "duplicate", original: prior, tick: m.tick });
    return;
  }
  if (p.recentCommands.size >= MAX_COMMANDS_PER_MATCH) {
    m.acks.push({ slot, commandId: cmd.commandId, status: "rejected", reason: "command_limit", tick: m.tick });
    return;
  }
  const reject = (reason: Extract<CommandOutcome, { status: "rejected" }>["reason"]) => {
    const outcome: CommandOutcome = { status: "rejected", tick: m.tick, reason };
    remember(p, cmd.commandId, outcome);
    m.acks.push({ slot, commandId: cmd.commandId, status: "rejected", reason, tick: m.tick });
  };
  if (m.phase !== "regulation" && m.phase !== "overtime") return reject("phase");
  if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.z)) return reject("invalid_coordinates");
  const card = getCard(cmd.cardId);
  if (!card) return reject("unknown_card");
  const handIndex = p.hand.indexOf(cmd.cardId);
  if (handIndex < 0) return reject("not_in_hand");
  const bal = CARD_BALANCE[card.id]!;
  if (p.supply < bal.supply) return reject("insufficient_supply");
  // Forward deployment opens in a lane once the ENEMY outpost there has fallen (server-derived).
  const enemy = opponent(slot);
  const forwardLanes = [0, 1].map((l) => (m.structures.find((st) => st.owner === enemy && st.kind === "outpost" && st.lane === l)?.hp ?? 1) <= 0);
  const placement = checkPlacement(slot, card.id, cmd.x, cmd.z, forwardLanes);
  if (!placement.ok) return reject(placement.reason);

  // Atomic commit: Supply, rotation, entity creation, public telegraph.
  p.supply -= bal.supply;
  const next = p.queue.shift()!;
  p.hand[handIndex] = next;
  p.queue.push(card.id);
  const entity = spawnEntity(m, slot, card.id, cmd.x, cmd.z);
  const outcome: CommandOutcome = { status: "accepted", tick: m.tick, entityId: entity.id };
  remember(p, cmd.commandId, outcome);
  m.acks.push({ slot, commandId: cmd.commandId, status: "accepted", tick: m.tick });
  m.replay.inputs.push({ tick: m.tick, slot, kind: "command", command: { ...cmd } });
}

/**
 * Scenario-harness spawn (balance lab / tests only). Bypasses hand, Supply and placement rules;
 * never reachable from the network command path.
 */
export function spawnForScenario(m: Match, owner: Slot, cardId: string, x: number, z: number): Entity {
  return spawnEntity(m, owner, cardId, x, z);
}

function spawnEntity(m: Match, owner: Slot, cardId: string, x: number, z: number): Entity {
  const card = getCard(cardId)!;
  const bal = CARD_BALANCE[cardId]!;
  const f = forwardSign(owner);
  // x === 0 is ambiguous: resolve in the owner's frame so mirrored spawns pick mirrored lanes.
  const lane: 0 | 1 = x === 0 ? (owner === 0 ? 0 : 1) : laneOf(x);
  const laneX = ARENA.laneX[lane];
  const e: Entity = {
    id: m.nextEntityId++,
    owner,
    cardId,
    kind: card.kind,
    unitClass: card.unitClass,
    layer: card.layer,
    x: q(x),
    z: q(z),
    heading: f > 0 ? 0 : Math.PI,
    hp: bal.hp,
    maxHp: bal.hp,
    speed: bal.speed,
    state: "active",
    lane,
    waypoints: [],
    spawnTick: m.tick,
    expiresTick: null,
    target: null,
    route: null,
    targetClass: targetClassOf(card.unitClass),
    radius: card.kind === "effect" || card.kind === "mine" ? (bal.radius ?? 1) : (UNIT_RADIUS[card.unitClass] ?? 0.5),
    weapon: WEAPONS[cardId] ?? null,
    cooldown: 0,
    aim: null,
    shotTick: 0,
    aimX: 0,
    aimZ: 0,
  };
  void laneX;
  switch (card.kind) {
    case "ground":
    case "helicopter":
      e.state = "moving";
      e.waypoints = laneWaypoints(m, e);
      break;
    case "emplacement":
    case "mine":
    case "effect":
      e.state = "active";
      e.expiresTick = m.tick + (bal.lifetimeTicks ?? TICK_RATE);
      break;
    case "sortie": {
      // Entry from the owner's baseline edge, along the lane-agnostic straight line through the target.
      e.state = "warning";
      e.target = { x, z };
      e.expiresTick = m.tick + SORTIE.warningTicks;
      const fromZ = -f * (ARENA.halfLength + 2);
      const toZ = f * (ARENA.halfLength + 2);
      e.route = { fromX: x, fromZ, toX: x, toZ };
      e.x = x;
      e.z = fromZ;
      m.events.push({ id: `warn:${e.id}`, type: "sortie_warning", entityId: e.id, owner, cardId, x, z, endsTick: e.expiresTick, tick: m.tick });
      break;
    }
  }
  m.entities.set(e.id, e);
  m.events.push({ id: `dep:${e.id}`, type: "deployed", entityId: e.id, owner, cardId, x, z, tick: m.tick });
  return e;
}

function updateEntities(m: Match): void {
  const { hits, shielded } = combatTick(m);
  // Simultaneous damage resolution (Covering Fire shield reduces damage taken; mines included).
  for (const h of hits) {
    if (h.ref.kind === "entity") {
      const e = m.entities.get(h.ref.id);
      if (e) e.hp -= shielded.has(e.id) ? h.amount * COVERING_FIRE.damageTakenMultiplier : h.amount;
    } else {
      const id = h.ref.id;
      const s = m.structures.find((x) => x.id === id);
      if (s && s.hp > 0) s.hp = Math.max(0, s.hp - h.amount);
    }
  }
  // Structure destruction accounting (once per structure).
  for (const s of m.structures) {
    if (s.hp > 0 || s.destroyedTick !== undefined) continue;
    s.destroyedTick = m.tick;
    if (s.kind === "outpost") m.players[s.owner === 0 ? 1 : 0].outpostsDestroyed++;
    m.events.push({ id: `sdes:${s.id}`, type: "structure_destroyed", structureId: s.id, owner: s.owner, kind: s.kind, tick: m.tick });
    // Units holding in that lane re-path toward the HQ.
    for (const e of m.entities.values()) if ((e.kind === "ground" || e.kind === "helicopter") && e.owner !== s.owner) e.waypoints = [];
  }
  const removed: number[] = [];
  for (const e of [...m.entities.values()].sort((a, b) => a.id - b.id)) {
    if (e.hp <= 0) {
      m.entities.delete(e.id);
      if (e.kind === "mine") m.events.push({ id: `exp:${e.id}`, type: "expired", entityId: e.id, tick: m.tick });
      else m.events.push({ id: `des:${e.id}`, type: "destroyed", entityId: e.id, owner: e.owner, cardId: e.cardId, x: e.x, z: e.z, tick: m.tick });
      continue;
    }
    if (e.kind === "sortie") {
      updateSortie(m, e);
      if (e.state === "exit" && e.expiresTick !== null && m.tick >= e.expiresTick) removed.push(e.id);
    } else if (e.expiresTick !== null && m.tick >= e.expiresTick) {
      removed.push(e.id);
    }
  }
  for (const id of removed) {
    m.entities.delete(id);
    m.events.push({ id: `exp:${id}`, type: "expired", entityId: id, tick: m.tick });
  }
}

/**
 * Sortie state machine (presentation-relevant positions only in TECH-1; attack/interception
 * resolution arrives in TECH-4): warning -> pass -> exit -> removed.
 */
function updateSortie(m: Match, e: Entity): void {
  const r = e.route!;
  const total = SORTIE.passTicks + SORTIE.exitTicks;
  if (e.state === "warning" && m.tick >= e.expiresTick!) {
    e.state = "pass";
    e.expiresTick = m.tick + SORTIE.passTicks;
  } else if (e.state === "pass" && m.tick >= e.expiresTick!) {
    e.state = "exit";
    e.expiresTick = m.tick + SORTIE.exitTicks;
  }
  if (e.state === "pass" || e.state === "exit") {
    const elapsed = e.state === "pass" ? SORTIE.passTicks - (e.expiresTick! - m.tick) : SORTIE.passTicks + SORTIE.exitTicks - (e.expiresTick! - m.tick);
    const t = Math.min(1, elapsed / total);
    e.x = r.fromX + (r.toX - r.fromX) * t;
    e.z = r.fromZ + (r.toZ - r.fromZ) * t;
    e.heading = Math.atan2(r.toX - r.fromX, r.toZ - r.fromZ);
  }
}

function checkVictory(m: Match): void {
  // HQ destruction wins at the end of the tick; simultaneous HQ destruction is a draw.
  const hqDown = ([0, 1] as Slot[]).map((s) => m.structures.some((st) => st.owner === s && st.kind === "hq" && st.hp <= 0));
  if (hqDown[0] && hqDown[1]) return endMatch(m, { winner: null, reason: "draw" });
  if (hqDown[0]) return endMatch(m, { winner: 1, reason: "hq_destroyed" });
  if (hqDown[1]) return endMatch(m, { winner: 0, reason: "hq_destroyed" });
  // Overtime: the first player ahead on destroyed Outposts wins (equal same-tick destruction continues).
  if (m.phase === "overtime") {
    const [a, b] = [m.players[0].outpostsDestroyed, m.players[1].outpostsDestroyed];
    if (a !== b) endMatch(m, { winner: a > b ? 0 : 1, reason: "overtime_outpost" });
  }
}

/** FNV-1a over quantized authoritative state. Same-version, same-platform replay comparison only. */
export function checksum(m: Match): number {
  let h = 0x811c9dc5;
  const mix = (n: number) => {
    h ^= n | 0;
    h = Math.imul(h, 0x01000193);
  };
  mix(m.tick);
  mix(["waiting", "countdown", "regulation", "overtime", "ended"].indexOf(m.phase));
  for (const p of m.players) {
    mix(p.supply);
    mix(p.regenProgress);
    for (const c of p.hand) for (let i = 0; i < c.length; i++) mix(c.charCodeAt(i));
  }
  for (const e of m.entities.values()) {
    mix(e.id);
    mix(Math.round(e.x * 1000));
    mix(Math.round(e.z * 1000));
    mix(Math.round(e.hp));
    mix(e.boostTagged?.length ?? 0);
  }
  for (const s of m.structures) mix(Math.round(s.hp));
  for (const p of m.players) mix(p.outpostsDestroyed);
  return h >>> 0;
}
