/**
 * Client network session. Sends commands, receives authoritative public state (Colyseus schema),
 * private owner-only state and acknowledgements. It never advances the simulation.
 */
import { Callbacks, Client, type Room } from "@colyseus/sdk";
import { CONTENT_VERSION } from "@warline/content";

/**
 * Poll the deployed client's version.json until it matches the server, then hard-reload.
 * Gives up after ~5 minutes (e.g. the server is the stale side).
 */
async function waitForClient(serverVersion: string): Promise<boolean> {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(new URL(`version.json?t=${Date.now()}`, document.baseURI), { cache: "no-store" });
      if (r.ok && (await r.json()).content === serverVersion) {
        const u = new URL(location.href);
        u.searchParams.set("v", String(Date.now()));
        location.replace(u.toString());
        return true;
      }
    } catch {
      /* offline / not deployed yet */
    }
    await new Promise((res) => setTimeout(res, i < 6 ? 5000 : 10000));
  }
  return false;
}
import { PROTOCOL_VERSION, ROOM_NAME, type AckMsg, type HelloMsg, type PrivateMsg, type SimEvent } from "@warline/protocol";
import { serverUrl } from "../config.ts";

/** Anonymous random id per device, so telemetry can count unique players. No account behind it. */
function playerId(): string {
  const KEY = "warline.playerId";
  try {
    let id = localStorage.getItem(KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,40}$/.test(id)) {
      id = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "anon-nostorage";
  }
}

export type SessionStatus = "idle" | "connecting" | "connected" | "reconnecting" | "closed" | "error";

export interface EntityLike {
  id: number;
  owner: number;
  cardId: string;
  x: number;
  z: number;
  heading: number;
  hp: number;
  maxHp: number;
  state: string;
  tx: number;
  tz: number;
  stateEndTick: number;
  shotTick: number;
  aimX: number;
  aimZ: number;
}

export interface StructureLike {
  id: string;
  owner: number;
  kind: string;
  hp: number;
  maxHp: number;
  shotTick: number;
  aimX: number;
  aimZ: number;
}

export interface SessionListener {
  onEntity?(e: EntityLike): void;
  onEntityRemoved?(id: number): void;
  onStructure?(s: StructureLike): void;
  onTick?(tick: number): void;
  onAck?(ack: AckMsg): void;
  onEvents?(events: SimEvent[]): void;
}

const TOKEN_KEY = "warline.reconnect";

let cmdSeq = 0;
function newCommandId(): string {
  cmdSeq++;
  const rnd = Math.random().toString(36).slice(2, 8);
  return `c${Date.now().toString(36)}-${cmdSeq}-${rnd}`;
}

export class NetSession {
  readonly client = new Client(serverUrl());
  room: Room | null = null;
  status: SessionStatus = "idle";
  error: string | null = null;
  hello: HelloMsg | null = null;
  priv: PrivateMsg | null = null;
  privAt = 0;
  rttMs: number | null = null;
  lastReject: { reason: string; at: number } | null = null;
  /** Set when the server runs different rules/content than this client bundle. */
  versionMismatch: string | null = null;
  serverTick = 0;
  pending = new Map<string, { cardId: string; x: number; z: number; at: number }>();
  /** Bumped on every change for React subscriptions. */
  version = 0;
  private subs = new Set<() => void>();
  private listener: SessionListener = {};
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private detachState: (() => void)[] = [];

  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  };
  getVersion = () => this.version;
  private bump() {
    this.version++;
    for (const f of this.subs) f();
  }

  setListener(l: SessionListener) {
    this.listener = l;
    // Replay current state so a late-attached view gets the full baseline.
    const st = this.room?.state as { entities?: Map<string, EntityLike>; structures?: Map<string, StructureLike> } | undefined;
    st?.entities?.forEach((e) => l.onEntity?.(e));
    st?.structures?.forEach((s) => l.onStructure?.(s));
  }

  async createRoom(mode: "private" | "bot", deck?: string[], name?: string, botLevel?: "easy" | "normal" | "hard") {
    return this.connect(() => this.client.create(ROOM_NAME, { protocolVersion: PROTOCOL_VERSION, playerId: playerId(), mode, ...(deck ? { deck } : {}), ...(name ? { name } : {}), ...(mode === "bot" && botLevel ? { botLevel } : {}) }));
  }

  async joinRoom(roomId: string, deck?: string[], name?: string) {
    return this.connect(() => this.client.joinById(roomId.toUpperCase().replace(/[^A-Z0-9]/g, ""), { protocolVersion: PROTOCOL_VERSION, playerId: playerId(), mode: "private", ...(deck ? { deck } : {}), ...(name ? { name } : {}) }));
  }

  /** Restore a seat after a page reload within the grace period. */
  async tryResume(): Promise<boolean> {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return false;
    try {
      await this.connect(() => this.client.reconnect(raw));
      return true;
    } catch {
      sessionStorage.removeItem(TOKEN_KEY);
      this.status = "idle";
      this.error = null;
      this.bump();
      return false;
    }
  }

  private async connect(fn: () => Promise<Room>) {
    this.status = "connecting";
    this.error = null;
    this.bump();
    try {
      const room = await fn();
      this.attach(room);
    } catch (e) {
      this.status = "error";
      this.error = e instanceof Error ? e.message : String(e);
      this.bump();
      throw e;
    }
  }

  private attach(room: Room) {
    this.room = room;
    this.status = "connected";
    sessionStorage.setItem(TOKEN_KEY, room.reconnectionToken);
    room.onMessage("hello", (m: HelloMsg) => {
      this.hello = m;
      if (m.contentVersion === CONTENT_VERSION) this.versionMismatch = null;
      else {
        // Server and client deploy separately (Render vs Pages): the server is often live a minute
        // or two before the new client. Wait for the matching client build, then reload once.
        this.versionMismatch = "A new version is being deployed — reloading automatically…";
        sessionStorage.removeItem(TOKEN_KEY);
        void waitForClient(m.contentVersion).then((ok) => {
          if (!ok) {
            this.versionMismatch = `Version mismatch (server ${m.contentVersion}, app ${CONTENT_VERSION}). Try reloading in a minute.`;
            this.bump();
          }
        });
      }
      this.bump();
    });
    room.onMessage("private", (m: PrivateMsg) => {
      this.priv = m;
      this.privAt = performance.now();
      this.bump();
    });
    room.onMessage("ack", (a: AckMsg) => {
      this.pending.delete(a.commandId);
      if (a.status === "rejected") this.lastReject = { reason: a.reason ?? "rejected", at: performance.now() };
      this.listener.onAck?.(a);
      this.bump();
    });
    room.onMessage("events", (m: { events: SimEvent[] }) => this.listener.onEvents?.(m.events));
    room.onMessage("pong", (m: { t: number }) => {
      this.rttMs = performance.now() - m.t;
      this.bump();
    });
    room.onMessage("error", () => {});
    room.onDrop(() => {
      this.status = "reconnecting";
      this.bump();
    });
    room.onReconnect(() => {
      this.status = "connected";
      sessionStorage.setItem(TOKEN_KEY, room.reconnectionToken);
      this.bump();
    });
    room.onLeave(() => {
      this.status = "closed";
      sessionStorage.removeItem(TOKEN_KEY);
      this.stopPing();
      this.bump();
    });
    room.onError((code, message) => {
      this.error = `${code} ${message ?? ""}`;
      this.bump();
    });

    const entitySubs = new Map<number, () => void>();
    const cb = Callbacks.get(room as never) as unknown as {
      onAdd: (prop: string, h: (v: never, k: string) => void, immediate?: boolean) => () => void;
      onRemove: (prop: string, h: (v: never, k: string) => void) => () => void;
      onChange: (inst: object, h: () => void) => () => void;
      listen: (prop: string, h: (v: never) => void, immediate?: boolean) => () => void;
    };
    this.detachState.push(
      cb.onAdd("entities", (e: EntityLike) => {
        this.listener.onEntity?.(e);
        entitySubs.set(e.id, cb.onChange(e, () => this.listener.onEntity?.(e)));
      }),
      cb.onRemove("entities", (e: EntityLike) => {
        entitySubs.get(e.id)?.();
        entitySubs.delete(e.id);
        this.listener.onEntityRemoved?.(e.id);
      }),
      () => {
        for (const off of entitySubs.values()) off();
        entitySubs.clear();
      },
      cb.onAdd("structures", (s: StructureLike) => {
        this.listener.onStructure?.(s);
        cb.onChange(s, () => this.listener.onStructure?.(s));
      }),
      cb.listen("tick", (t: number) => {
        this.serverTick = t;
        this.expirePending();
        this.listener.onTick?.(t);
      }),
    );
    room.onStateChange(() => this.bump());
    this.startPing();
    this.bump();
  }

  private startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => this.room?.send("ping", { t: performance.now() }), 2000);
  }
  private stopPing() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  ready() {
    this.room?.send("ready");
  }

  /** Input is only accepted while connected: nothing is queued through an outage. */
  get canSend(): boolean {
    return this.status === "connected" && !!this.room && !this.versionMismatch;
  }

  /** Sends a command; returns its id, or null if not connected. Effects stay provisional until acked. */
  deploy(cardId: string, x: number, z: number): string | null {
    if (!this.canSend) return null;
    const commandId = newCommandId();
    this.pending.set(commandId, { cardId, x, z, at: performance.now() });
    this.room!.send("deploy", { commandId, cardId, x, z, seenTick: this.serverTick });
    this.bump();
    return commandId;
  }

  /** Pending commands with no answer for 5 s are dropped from the UI (server outcome still authoritative). */
  onPendingExpired: ((commandId: string) => void) | null = null;
  private expirePending() {
    const now = performance.now();
    for (const [id, p] of this.pending) {
      if (now - p.at > 5000) {
        this.pending.delete(id);
        this.onPendingExpired?.(id);
      }
    }
  }

  rematch() {
    if (this.canSend) this.room!.send("rematch");
  }

  async leave() {
    this.room?.send("leave_match");
    await this.room?.leave(true).catch(() => {});
    sessionStorage.removeItem(TOKEN_KEY);
    this.dispose();
  }

  dispose() {
    this.stopPing();
    for (const d of this.detachState) d();
    this.detachState = [];
    this.room = null;
    this.status = "closed";
    this.bump();
  }

  get state(): Record<string, unknown> | null {
    return (this.room?.state as Record<string, unknown>) ?? null;
  }
}
