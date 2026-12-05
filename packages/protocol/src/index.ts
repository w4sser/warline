/**
 * Versioned, transport-neutral wire contract. Every incoming payload is validated at
 * runtime with these schemas; TypeScript types alone are never trusted.
 */
import { z } from "zod";
import { validateDeck } from "@warline/content";
import type { CommandAck, PrivateView, SimEvent } from "@warline/simulation";

export const PROTOCOL_VERSION = 1;
export const ROOM_NAME = "warline";

const finite = z.number().refine(Number.isFinite, "must be finite");

export const JoinOptionsSchema = z
  .object({
    protocolVersion: z.literal(PROTOCOL_VERSION),
    mode: z.enum(["private", "bot"]),
    name: z.string().trim().min(1).max(24).optional(),
    /** Anonymous random per-device id (telemetry: unique players). Not an account. */
    playerId: z.string().regex(/^[A-Za-z0-9_-]{8,40}$/).optional(),
    deck: z.array(z.string().max(32)).length(8).refine(validateDeck, "invalid deck").optional(),
    /** Training bot strength (bot mode only). FTUE starts easy. */
    botLevel: z.enum(["easy", "normal", "hard"]).optional(),
    /** Tempo test preset chosen by the room creator (owner 2026-12-05). */
    tempo: z.enum(["standard", "fast_units", "fast_supply"]).optional(),
  })
  .strict();
export type JoinOptions = z.infer<typeof JoinOptionsSchema>;

/** Client -> server messages. */
export const ClientMsg = {
  ready: "ready",
  deploy: "deploy",
  leaveMatch: "leave_match",
  rematch: "rematch",
  /** Diagnostics only (RTT). Never authority. */
  ping: "ping",
} as const;

export const DeployCardSchema = z
  .object({
    commandId: z.string().min(1).max(64),
    cardId: z.string().min(1).max(32),
    x: finite,
    z: finite,
    /**
     * Last authoritative tick the client had seen when the player issued the command. Used only
     * to reject commands that sat in a reconnect queue (stale input); never grants authority.
     */
    seenTick: z.number().int().nonnegative().optional(),
  })
  .strict();
export type DeployCardMsg = z.infer<typeof DeployCardSchema>;

export const PingSchema = z.object({ t: finite }).strict();
export const EmptySchema = z.object({}).strict().optional();

/** Server -> client messages. */
export const ServerMsg = {
  hello: "hello",
  private: "private",
  ack: "ack",
  events: "events",
  pong: "pong",
  error: "error",
  /** Elo change after a rated PvP match (sent to each player privately). */
  rating: "rating",
} as const;

export interface RatingMsg {
  before: number;
  after: number;
  delta: number;
}

/** Commands issued against a view older than this many ticks are rejected as stale. */
export const STALE_COMMAND_TICKS = 40;

export interface HelloMsg {
  protocolVersion: number;
  contentVersion: string;
  simulationVersion: string;
  slot: 0 | 1;
  mode: "private" | "bot";
  roomId: string;
  tickRate: number;
}
export type PrivateMsg = PrivateView;
export type AckMsg = Omit<CommandAck, "slot">;
export interface EventsMsg {
  events: SimEvent[];
}
export interface ErrorMsg {
  code: string;
  message: string;
}

/** Public synchronized state shape (mirrors the server's Colyseus schema). */
export interface PublicPlayerState {
  slot: number;
  name: string;
  connected: boolean;
  ready: boolean;
  isBot: boolean;
  outpostsDestroyed: number;
  rematch: boolean;
}
export interface PublicEntityState {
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
}
export interface PublicStructureState {
  id: string;
  owner: number;
  kind: string;
  hp: number;
  maxHp: number;
}
export interface PublicMatchState {
  tick: number;
  phase: string;
  phaseRemainingTicks: number;
  mode: string;
  players: Map<string, PublicPlayerState>;
  entities: Map<string, PublicEntityState>;
  structures: Map<string, PublicStructureState>;
  resultId: string;
  winner: number;
  resultReason: string;
}

export type { CommandAck, PrivateView, SimEvent };
