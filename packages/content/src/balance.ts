/**
 * Balance data. ALL values are initial hypotheses for playtesting (design brief v0.7),
 * not final tuning. Combat stats are placeholders until TECH-2/TECH-3.
 */
export const BALANCE_VERSION = "bal-0.1.0";

export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

export const MATCH_RULES = {
  supplyCap: 10,
  supplyStart: 5,
  /** 1 Supply every 2.8 s -> 56 ticks at 20 Hz. */
  regenIntervalTicks: 56,
  /** 1 Supply every 1.4 s in the last minute and overtime. */
  regenIntervalFastTicks: 28,
  countdownTicks: 3 * TICK_RATE,
  regulationTicks: 180 * TICK_RATE,
  fastRegenFromRemainingTicks: 60 * TICK_RATE,
  overtimeTicks: 60 * TICK_RATE,
  /** Reconnect grace (seconds) — hypothesis. */
  reconnectGraceSeconds: 30,
} as const;

export const STRUCTURE_HP = { hq: 4000, outpost: 2500 } as const;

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
  strf9040: { supply: 4, hp: 900, speed: 1.3 },
  rifle: { supply: 2, hp: 360, speed: 1.0 },
  antiarmor: { supply: 3, hp: 280, speed: 0.95 },
  bunker: { supply: 3, hp: 1000, speed: 0, lifetimeTicks: 30 * TICK_RATE },
  mines: { supply: 2, hp: 1, speed: 0, lifetimeTicks: 25 * TICK_RATE, radius: 1.2 },
  gepard: { supply: 4, hp: 800, speed: 1.1 },
  hind: { supply: 5, hp: 900, speed: 1.6 },
  viggen: { supply: 4, hp: 1, speed: 0, radius: 2.0 },
  draken: { supply: 4, hp: 1, speed: 0, radius: 2.5 },
  coverfire: { supply: 2, hp: 1, speed: 0, lifetimeTicks: 3 * TICK_RATE, radius: 2.2 },
  jeep: { supply: 2, hp: 420, speed: 2.2 },
};

/** Fixed-wing sortie lifecycle timings (ticks). Warning window hypothesis: 1.5–2.5 s. */
export const SORTIE = {
  warningTicks: 2 * TICK_RATE,
  passTicks: Math.round(1.6 * TICK_RATE),
  exitTicks: Math.round(0.8 * TICK_RATE),
} as const;

export function cardCost(cardId: string): number {
  const b = CARD_BALANCE[cardId];
  if (!b) throw new Error(`No balance for card ${cardId}`);
  return b.supply;
}
