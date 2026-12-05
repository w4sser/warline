import type { Slot, StructureKind, CardKind, UnitClass, TargetClass, TempoPreset, Weapon } from "@warline/content";

export type Phase = "waiting" | "countdown" | "regulation" | "overtime" | "ended";

export interface MatchConfig {
  matchId: string;
  seed: number;
  decks: [string[], string[]];
  /** Test/dev-only timing overrides (recorded in the replay header). */
  timing?: { regulationTicks?: number; overtimeTicks?: number };
  /** Tempo test preset (default standard). */
  tempo?: TempoPreset;
}

export interface PlayerState {
  slot: Slot;
  ready: boolean;
  supply: number;
  /** Ticks accumulated toward the next Supply point. */
  regenProgress: number;
  hand: string[];
  /** Cycle queue: queue[0] is the "next" card. */
  queue: string[];
  /**
   * Every command id processed this match -> outcome. Ids are never reusable within a match
   * (bounded by MAX_COMMANDS_PER_MATCH), so a retransmission can never charge or spawn twice.
   */
  recentCommands: Map<string, CommandOutcome>;
  outpostsDestroyed: number;
}

export type EntityState = "moving" | "holding" | "engaging" | "warning" | "pass" | "exit" | "active" | "deployed";

/** Reference to an attackable thing: an entity id or a structure id. */
export type TargetRef = { kind: "entity"; id: number } | { kind: "structure"; id: string };

/** Shared combat fields for units and structures. */
export interface Combatant {
  weapon: Weapon | null;
  /** Ticks until the weapon can fire again. */
  cooldown: number;
  aim: TargetRef | null;
  /** Tick of the last shot and where it was aimed (public, for presentation). */
  shotTick: number;
  aimX: number;
  aimZ: number;
}

export interface Entity extends Combatant {
  id: number;
  targetClass: TargetClass;
  /** Separation radius (m). */
  radius: number;
  owner: Slot;
  cardId: string;
  kind: CardKind;
  unitClass: UnitClass;
  layer: number;
  x: number;
  z: number;
  /** Facing angle in radians around +Y, canonical frame (0 = +Z). */
  heading: number;
  hp: number;
  maxHp: number;
  speed: number;
  state: EntityState;
  lane: 0 | 1;
  waypoints: { x: number; z: number }[];
  spawnTick: number;
  /** For timed entities (emplacement/mine/effect): tick at which it expires. For sorties: phase end tick. */
  expiresTick: number | null;
  /** Sortie target point and route. */
  target: { x: number; z: number } | null;
  route: { fromX: number; fromZ: number; toX: number; toZ: number } | null;
  /** Covering Fire: ids of friendly units tagged for the boost during this effect's lifetime. */
  boostTagged?: number[];
  /** Sortie progress along its route [0,1], and its single attack budget. */
  progress?: number;
  releaseAt?: number;
  attackSpent?: boolean;
  /** Last attacker (statistics only). */
  lastHitBy?: HitSource;
  /** Ksp 58 team: ticks spent digging in (≥ MG_TEAM.setupTicks = dug in). */
  setup?: number;
  /** Transport helicopter: tick at which unloading completes; true once cargo is out. */
  unloadAt?: number;
  dropped?: boolean;
  /** Strb 90 RBS 17 missile cooldown (ticks). */
  missileCooldown?: number;
}

export interface Structure extends Combatant {
  id: string;
  halfSize: number;
  destroyedTick?: number;
  owner: Slot;
  kind: StructureKind;
  lane: 0 | 1 | null;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
}

/** Who dealt a hit (balance statistics only — never affects the simulation). */
export interface HitSource {
  owner: Slot;
  /** Card id, or "tower_outpost" / "tower_hq" for structures. */
  cardId: string;
}

/** Per-match balance statistics, per slot and card. Not part of the checksum or replay. */
export interface MatchStats {
  deployed: [Record<string, number>, Record<string, number>];
  unitDamage: [Record<string, number>, Record<string, number>];
  structureDamage: [Record<string, number>, Record<string, number>];
  kills: [Record<string, number>, Record<string, number>];
  /** Tick of every counted deploy, per player (tempo telemetry). */
  deployTicks: [number[], number[]];
  /** First tick any damage landed (time to first contact). */
  firstHitTick: number | null;
  /** Tick the regulation phase began. */
  regulationStartTick: number;
}

export interface MatchResult {
  resultId: string;
  winner: Slot | null;
  reason: "hq_destroyed" | "outposts" | "overtime_outpost" | "sudden_death" | "tiebreak_lowest_structure" | "tiebreak_damage" | "draw" | "forfeit";
  tick: number;
}

export interface DeployCommand {
  type: "deploy";
  commandId: string;
  cardId: string;
  x: number;
  z: number;
}

export type Command = DeployCommand;

export type RejectReason =
  | "phase"
  | "not_in_hand"
  | "insufficient_supply"
  | "invalid_coordinates"
  | "out_of_bounds"
  | "wrong_half"
  | "river"
  | "structure"
  | "deploy_zone"
  | "unknown_card"
  | "rate_limited"
  | "command_limit"
  | "malformed"
  | "stale";

export type CommandOutcome =
  | { status: "accepted"; tick: number; entityId: number }
  | { status: "rejected"; tick: number; reason: RejectReason };

export interface CommandAck {
  slot: Slot;
  commandId: string;
  /** "duplicate" = same commandId seen before; original outcome attached, state unchanged. */
  status: "accepted" | "rejected" | "duplicate";
  reason?: RejectReason;
  original?: CommandOutcome;
  tick: number;
}

/** Presentation-relevant rule events (idempotent ids). */
export type SimEvent =
  | { id: string; type: "phase"; phase: Phase; tick: number }
  | { id: string; type: "deployed"; entityId: number; owner: Slot; cardId: string; x: number; z: number; tick: number }
  | { id: string; type: "expired"; entityId: number; tick: number }
  | { id: string; type: "destroyed"; entityId: number; owner: Slot; cardId: string; x: number; z: number; tick: number }
  | { id: string; type: "mine_triggered"; entityId: number; victimId: number; x: number; z: number; tick: number }
  | { id: string; type: "structure_destroyed"; structureId: string; owner: Slot; kind: StructureKind; tick: number }
  | { id: string; type: "sortie_release"; entityId: number; owner: Slot; cardId: string; x: number; z: number; targets: number; tick: number }
  | { id: string; type: "sortie_missed"; entityId: number; owner: Slot; cardId: string; reason: "no_target" | "cancelled"; tick: number }
  | { id: string; type: "intercepted"; entityId: number; owner: Slot; by: number; targetId: number; targetCard: string; beforeRelease: boolean; x: number; z: number; tick: number }
  | { id: string; type: "barrage_impact"; entityId: number; owner: Slot; x: number; z: number; index: number; targets: number; tick: number }
  | { id: string; type: "sortie_warning"; entityId: number; owner: Slot; cardId: string; x: number; z: number; endsTick: number; tick: number }
  | { id: string; type: "match_end"; result: MatchResult; tick: number };

export interface ReplayRecord {
  header: {
    simulationVersion: string;
    contentVersion: string;
    matchId: string;
    seed: number;
    decks: [string[], string[]];
    timing?: { regulationTicks?: number; overtimeTicks?: number };
    tempo?: TempoPreset;
  };
  /** Accepted lifecycle inputs in authoritative order. */
  inputs: ReplayInput[];
  checksums: { tick: number; value: number }[];
}

export type ReplayInput =
  | { tick: number; slot: Slot; kind: "ready" }
  | { tick: number; slot: Slot; kind: "command"; command: Command }
  | { tick: number; slot: Slot; kind: "forfeit" };
