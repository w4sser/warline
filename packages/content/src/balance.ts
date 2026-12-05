/**
 * Balance data. ALL values are initial hypotheses for playtesting (design brief v0.7),
 * not final tuning. Combat stats are placeholders until TECH-2/TECH-3.
 */
export const BALANCE_VERSION = "bal-0.11.0";

export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

/**
 * Tempo test presets (owner 2026-12-05: "Clash Royale känns snabbare"). Chosen per match by the
 * player who starts it and recorded in telemetry, so the variants can be compared.
 */
export type TempoPreset = "standard" | "fast_units" | "fast_supply";
export const TEMPO_PRESETS: Record<TempoPreset, { label: string; speedScale: number; regenTicks?: { normal: number; fast: number; overtime: number } }> = {
  standard: { label: "Standard", speedScale: 1 },
  /** Units move 25 % faster: fights start sooner, same economy. */
  fast_units: { label: "Fast units", speedScale: 1.25 },
  /** 1 Supply per 1.8 s (was 2.3 s), 0.9 s in the last minute, 0.45 s in overtime. */
  fast_supply: { label: "Fast supply", speedScale: 1, regenTicks: { normal: 36, fast: 18, overtime: 9 } },
};

export const MATCH_RULES = {
  supplyCap: 10,
  supplyStart: 5,
  /** 1 Supply every 2.3 s -> 46 ticks at 20 Hz. */
  regenIntervalTicks: 46,
  /** 1 Supply every 1.15 s in the last minute. */
  regenIntervalFastTicks: 23,
  /** Owner decision 2026-12-02: double Supply in sudden-death overtime (twice the last-minute rate). */
  regenIntervalOvertimeTicks: 12,
  countdownTicks: 3 * TICK_RATE,
  regulationTicks: 180 * TICK_RATE,
  fastRegenFromRemainingTicks: 60 * TICK_RATE,
  overtimeTicks: 60 * TICK_RATE,
  /** Reconnect grace (seconds) — hypothesis. */
  reconnectGraceSeconds: 30,
} as const;

export const STRUCTURE_HP = { hq: 2600, outpost: 1400 } as const;

export interface CardBalance {
  supply: number;
  hp: number;
  /** m/s for moving units. */
  speed: number;
  /** For emplacement/mine/effect: lifetime in ticks. For sorties: see SORTIE. */
  lifetimeTicks?: number;
  /** Effect / strike radius (m). */
  radius?: number;
}

export const CARD_BALANCE: Record<string, CardBalance> = {
  strv121: { supply: 5, hp: 1400, speed: 1.0 },
  strf9040: { supply: 4, hp: 820, speed: 1.3 },
  rifle: { supply: 2, hp: 360, speed: 1.0 },
  antiarmor: { supply: 3, hp: 280, speed: 0.95 },
  bunker: { supply: 3, hp: 1000, speed: 0, lifetimeTicks: 30 * TICK_RATE },
  mines: { supply: 2, hp: 1, speed: 0, lifetimeTicks: 25 * TICK_RATE, radius: 1.2 },
  gepard: { supply: 4, hp: 800, speed: 1.1 },
  hind: { supply: 5, hp: 900, speed: 1.6 },
  viggen: { supply: 4, hp: 160, speed: 0, radius: 2.0 },
  draken: { supply: 4, hp: 160, speed: 0, radius: 3.0 },
  barrage: { supply: 3, hp: 1, speed: 0, lifetimeTicks: Math.round(3.1 * TICK_RATE), radius: 2.2 },
  coverfire: { supply: 2, hp: 1, speed: 0, lifetimeTicks: 4 * TICK_RATE, radius: 2.4 },
  jeep: { supply: 2, hp: 420, speed: 2.2 },
  /** Owner request 2026-12-04 (Lord's design input): high-cost super-unit that raises the stakes. */
  tiger2: { supply: 8, hp: 2400, speed: 0.5 }, // bal-0.11.0 (telemetry: ~3000 dmg/deploy, 8 games): was 3000; before 2026-12-04 3800 / 0.55
  /** Owner request 2026-12-04 (RA2 archetypes → real units). Hypotheses for playtesting. */
  strb90: { supply: 4, hp: 560, speed: 1.6 }, // bal-0.11.0 (telemetry: ~1900 dmg/deploy at 3 supply): was 3 / 700
  rbs70: { supply: 3, hp: 320, speed: 1.0 },
  hkp4: { supply: 6, hp: 650, speed: 2.4 },
  mg58: { supply: 3, hp: 380, speed: 0.9 },
};

/** Fixed-wing sortie lifecycle timings (ticks). Warning window hypothesis: 1.5–2.5 s. */
/**
 * Fixed-wing sorties (TECH-4). Lifecycle: committed → public warning → entry from the owner's
 * baseline → bounded attack/interception window around the marked point → release or cancelled →
 * exit → cleanup. Game abstractions, not real aircraft capabilities. Values are hypotheses.
 */
export interface SortieDef {
  role: "strike" | "intercept";
  warningTicks: number;
  /** m/s along the authored straight route. */
  speed: number;
  hp: number;
  /** Strike: area damage per target class at the marked point (towers incl. HQ take TOWER_CHIP_MULTIPLIER of `structure`). */
  damage?: Partial<Record<"infantry" | "light" | "armor" | "structure", number>>;
  /** Strike radius / interception radius around the marked point (m). */
  radius: number;
  /** Interceptor: half-length of the eligible window along the route around the marked point (m). */
  holdTicks?: number;
  /** Interceptor: damage to a helicopter (sorties hit before release are cancelled outright). */
  vsHelicopter?: number;
  /** Interceptor fallback (owner request): gun run on the marked ground when there is no air target. */
  strafe?: { radius: number; damage: Partial<Record<"infantry" | "light" | "armor", number>> };
}

export const SORTIES: Record<string, SortieDef> = {
  viggen: { role: "strike", warningTicks: 2 * TICK_RATE, speed: 14, hp: 160, radius: 2.0, damage: { infantry: 300, light: 260, armor: 200, structure: 400 } },
  draken: { role: "intercept", warningTicks: Math.round(0.8 * TICK_RATE), speed: 18, hp: 160, radius: 3.0, holdTicks: Math.round(1.5 * TICK_RATE), vsHelicopter: 900, strafe: { radius: 1.8, damage: { infantry: 150, light: 200, armor: 60 } } },
};

/** @deprecated kept for older callers; use SORTIES. */
export const SORTIE = { warningTicks: 2 * TICK_RATE, passTicks: Math.round(1.6 * TICK_RATE), exitTicks: Math.round(0.8 * TICK_RATE) } as const;

export function cardCost(cardId: string): number {
  const b = CARD_BALANCE[cardId];
  if (!b) throw new Error(`No balance for card ${cardId}`);
  return b.supply;
}

/**
 * Target classes used by authored damage profiles. A profile is an explicit, readable table
 * (no hidden universal multipliers): a weapon simply lists what it does to each class.
 */
export type TargetClass = "infantry" | "light" | "armor" | "air" | "structure";

export function targetClassOf(unitClass: string): TargetClass {
  switch (unitClass) {
    case "infantry":
      return "infantry";
    case "tank":
      return "armor";
    case "helicopter":
    case "jet":
      return "air";
    case "emplacement":
      return "structure";
    default:
      return "light";
  }
}

export interface Weapon {
  /** Damage per shot by target class. A missing class (or 0) means "cannot target" (target mask). */
  damage: Partial<Record<TargetClass, number>>;
  intervalTicks: number;
  /** Engagement range in metres. */
  range: number;
}

const t = (s: number) => Math.round(s * TICK_RATE);

/** Initial hypotheses (bal-0.2.0). Tuned against M01–M10 in docs/BALANCE.md, not real-world data. */
export const WEAPONS: Record<string, Weapon> = {
  // Armor: strong vs vehicles and structures, poor vs infantry (so AT infantry is a real answer).
  strv121: { damage: { infantry: 25, light: 160, armor: 170, structure: 150 }, intervalTicks: t(1.6), range: 4.0 },
  // IFV: sustained suppression of infantry/light units; weak vs armor.
  strf9040: { damage: { infantry: 60, light: 55, armor: 25, structure: 40 }, intervalTicks: t(0.6), range: 3.6 },
  rifle: { damage: { infantry: 22, light: 12, armor: 3, structure: 12 }, intervalTicks: t(0.8), range: 3.2 },
  // Slow, heavy single-target AT shots; nearly useless vs infantry.
  antiarmor: { damage: { infantry: 8, light: 110, armor: 300, structure: 60 }, intervalTicks: t(2.4), range: 4.2 },
  jeep: { damage: { infantry: 30, light: 18, armor: 4, structure: 12 }, intervalTicks: t(0.5), range: 3.0 },
  // Dedicated AA: long reach vs low air, token ground damage.
  gepard: { damage: { air: 90, infantry: 10, light: 12, armor: 4 }, intervalTicks: t(0.5), range: 5.5 },
  // Hind: anti-infantry / light gunship; cannot be hit by ground-only weapons.
  hind: { damage: { infantry: 45, light: 50, armor: 25, structure: 40 }, intervalTicks: t(0.7), range: 4.0 },
  // Tiger II: super-heavy. Hits everything on the ground hard but slowly; it is the threat, not a sniper.
  tiger2: { damage: { infantry: 40, light: 200, armor: 220, structure: 200 }, intervalTicks: t(3.3), range: 4.4 }, // bal-0.11.0: structure 300 -> 200, 3.0 s -> 3.3 s (a third of its damage went into towers)
  // Strb 90: heavy machine guns sweeping the banks; no reach to towers from the river anyway.
  strb90: { damage: { infantry: 28, light: 26, armor: 6, structure: 10 }, intervalTicks: t(0.5), range: 4.0 }, // bal-0.11.0: was 40/34 vs infantry/light
  // RBS 70: one missile at a time, long reach, air only (helicopters and in-flight sorties).
  rbs70: { damage: { air: 300 }, intervalTicks: t(1.6), range: 6.5 },
  // Ksp 58 team, on the move (see MG_TEAM for the dug-in profile).
  mg58: { damage: { infantry: 24, light: 14, armor: 2, structure: 12 }, intervalTicks: t(0.5), range: 3.6 },
  // Bunker: short-range ground-only fire.
  bunker: { damage: { infantry: 38, light: 34, armor: 8 }, intervalTicks: t(0.8), range: 4.3 },
};

/** Defensive structures fire at ground and (weakly) low air. They never engage sorties. */
export const STRUCTURE_WEAPONS: Record<"hq" | "outpost", Weapon> = {
  outpost: { damage: { infantry: 28, light: 32, armor: 36, air: 12 }, intervalTicks: t(1.0), range: 4.2 },
  hq: { damage: { infantry: 44, light: 48, armor: 48, air: 20 }, intervalTicks: t(1.0), range: 5.0 },
};

/** Collision / separation radius per unit class (m). */
export const UNIT_RADIUS: Record<string, number> = {
  infantry: 0.55,
  light_vehicle: 0.5,
  ifv: 0.62,
  aa: 0.62,
  tank: 0.68,
  helicopter: 0.8,
  emplacement: 0.8,
};
/** River craft: move only inside the river channel and patrol it bank to bank. */
export const NAVAL: ReadonlySet<string> = new Set(["strb90"]);
/** Transport helicopter: flies from its own baseline to the drop point, unloads, flies home. */
/** Owner 2026-12-04: Strb 90 lands an amphibious rifle section on the enemy bank shortly after deploy. */
export const AMPHIBIOUS = { strb90: { cargo: ["rifle"], unloadAfterTicks: t(1.2) } } as Record<string, { cargo: string[]; unloadAfterTicks: number }>;
/** Owner 2026-12-04: Strb 90 also carries RBS 17 (Hellfire): slow, long-range shots at vehicles and buildings near the river. */
export const NAVAL_MISSILE = {
  strb90: { damage: { light: 120, armor: 150, structure: 130 }, intervalTicks: t(6.0), range: 6.5 } as Weapon, // bal-0.11.0: was 150/180/160 every 4.5 s
} as Record<string, Weapon>;
export const TRANSPORT = { hkp4: { cargo: ["rifle", "rifle"], unloadTicks: t(0.8) } } as Record<string, { cargo: string[]; unloadTicks: number }>;
/**
 * Ksp 58 team: after standing still in contact for setupTicks it is dug in (weapon below, can't move);
 * with nothing to shoot it packs up over packTicks before moving again.
 */
export const MG_TEAM = {
  setupTicks: t(1.2),
  packTicks: t(0.8),
  deployed: { damage: { infantry: 48, light: 28, armor: 4, structure: 24 }, intervalTicks: t(0.5), range: 4.8 } as Weapon,
} as const;
/** Per-card collision radius overrides (m): the Tiger II is roughly twice a normal tank's size. */
export const CARD_RADIUS: Record<string, number> = { tiger2: 1.05 };

export const MINES = { damage: 750, triggerRadius: 1.2 } as const;
/**
 * Covering Fire (owner decision 2026-12-02): protects your units. Placement decides the mode:
 * - own half  → DEFENSIVE: your ground units in the area take ×damageTakenMultiplier.
 * - enemy half → OFFENSIVE (suppression): enemy ground units in the area deal ×suppressedDamageMultiplier.
 * Units tagged at any time during the lifetime keep the effect until expiry. No stacking.
 */
export const COVERING_FIRE = { damageTakenMultiplier: 0.5, suppressedDamageMultiplier: 0.5 } as const;
/** Extra distance beyond weapon range at which a unit notices and moves toward a target. */
export const AGGRO_EXTRA = 1.8;
/** Keep a target while it stays within range × this factor (prevents target flicker). */
export const TARGET_HYSTERESIS = 1.15;

/**
 * Artillery Barrage (owner request 2026-12-02): public warning, then a fixed impact sequence over the
 * marked area. Not interceptable; never damages an HQ (Outposts take reduced damage).
 */
export const BARRAGE = {
  warningTicks: Math.round(1.5 * TICK_RATE),
  impactEveryTicks: Math.round(0.5 * TICK_RATE),
  impacts: 3,
  damage: { infantry: 140, light: 90, armor: 40, structure: 150 } as Record<"infantry" | "light" | "armor" | "structure", number>,
} as const;

/**
 * Owner decision 2026-12-02 (playtest: one-minute infantry duels). Unit-vs-unit damage is scaled so
 * equal fights resolve in seconds, CR-style. Damage to structures is unchanged.
 */
export const UNIT_DAMAGE_SCALE = 2.5;
/**
 * Win-condition units (CR "targets buildings"): they ignore troops and only engage structures and
 * emplacements, so a push that survives the bridge always threatens a tower.
 */
export const BUILDING_TARGETERS: ReadonlySet<string> = new Set(["strv121"]);

/**
 * Owner decision 2026-12-02 (CR "crown tower damage"): Viggen and Artillery Barrage chip ALL towers,
 * including the HQ, at this fraction of their structure damage. Supersedes "never damages HQ".
 */
export const TOWER_CHIP_MULTIPLIER = 0.35;
