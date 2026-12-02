/** Colyseus public state schema: the server-derived PUBLIC projection only. */
import { schema, t, type SchemaType } from "@colyseus/schema";

export const PlayerSchema = schema(
  {
    slot: t.uint8(),
    name: t.string(),
    connected: t.boolean(),
    ready: t.boolean(),
    isBot: t.boolean(),
    outpostsDestroyed: t.uint8(),
    rematch: t.boolean(),
  },
  "Player",
);
export type PlayerSchema = SchemaType<typeof PlayerSchema>;

export const EntitySchema = schema(
  {
    id: t.uint32(),
    owner: t.uint8(),
    cardId: t.string(),
    x: t.float32(),
    z: t.float32(),
    heading: t.float32(),
    hp: t.float32(),
    maxHp: t.float32(),
    state: t.string(),
    tx: t.float32(),
    tz: t.float32(),
    stateEndTick: t.uint32(),
    shotTick: t.uint32(),
    aimX: t.float32(),
    aimZ: t.float32(),
  },
  "Entity",
);
export type EntitySchema = SchemaType<typeof EntitySchema>;

export const StructureSchema = schema(
  {
    id: t.string(),
    owner: t.uint8(),
    kind: t.string(),
    hp: t.float32(),
    maxHp: t.float32(),
    shotTick: t.uint32(),
    aimX: t.float32(),
    aimZ: t.float32(),
  },
  "Structure",
);
export type StructureSchema = SchemaType<typeof StructureSchema>;

export const MatchStateSchema = schema(
  {
    tick: t.uint32(),
    phase: t.string(),
    phaseRemainingTicks: t.uint32(),
    mode: t.string(),
    players: t.map(PlayerSchema),
    entities: t.map(EntitySchema),
    structures: t.map(StructureSchema),
    resultId: t.string(),
    /** 0/1 = winner slot, 2 = draw, 255 = no result yet. */
    winner: t.uint8(),
    resultReason: t.string(),
    /** Increments on every rematch so clients can reset presentation. */
    matchNumber: t.uint16(),
  },
  "MatchState",
);
export type MatchStateSchema = SchemaType<typeof MatchStateSchema>;
