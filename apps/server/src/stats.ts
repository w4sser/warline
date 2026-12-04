/**
 * Match statistics for balancing (owner request 2026-12-04).
 * One anonymous summary per finished match: mode, decks, winner/reason, duration and per-card
 * deploys, damage and kills. Kept in memory (last MAX matches), appended to a JSONL file when
 * WARLINE_STATS_FILE is set, and logged as one `[matchstats]` line so hosting logs keep a copy.
 * No player names, ids or room codes are stored.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { CONTENT_VERSION } from "@warline/content";
import type { Match } from "@warline/simulation";

export interface MatchSummary {
  v: 1;
  at: string;
  content: string;
  mode: "bot" | "pvp";
  botLevel?: string;
  durationS: number;
  winner: 0 | 1 | null;
  reason: string;
  players: {
    deck: string[];
    deployed: Record<string, number>;
    unitDamage: Record<string, number>;
    structureDamage: Record<string, number>;
    kills: Record<string, number>;
    outpostsLost: number;
    hqLost: boolean;
  }[];
}

const MAX = 2000;
const recent: MatchSummary[] = [];
const file = process.env.WARLINE_STATS_FILE;
if (file && existsSync(file)) {
  try {
    for (const line of readFileSync(file, "utf8").split("\n").slice(-MAX)) if (line.trim()) recent.push(JSON.parse(line));
  } catch {
    /* unreadable file: start fresh */
  }
}

const round = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v)]));

export function recordMatch(m: Match, mode: "bot" | "pvp", botLevel?: string): MatchSummary | null {
  if (!m.result) return null;
  const s: MatchSummary = {
    v: 1,
    at: new Date().toISOString(),
    content: CONTENT_VERSION,
    mode,
    ...(mode === "bot" ? { botLevel } : {}),
    durationS: Math.round(m.result.tick / 20),
    winner: m.result.winner,
    reason: m.result.reason,
    players: ([0, 1] as const).map((slot) => ({
      deck: m.config.decks[slot].slice(),
      deployed: { ...m.stats.deployed[slot] },
      unitDamage: round(m.stats.unitDamage[slot]),
      structureDamage: round(m.stats.structureDamage[slot]),
      kills: { ...m.stats.kills[slot] },
      outpostsLost: m.structures.filter((x) => x.owner === slot && x.kind === "outpost" && x.hp <= 0).length,
      hqLost: m.structures.some((x) => x.owner === slot && x.kind === "hq" && x.hp <= 0),
    })),
  };
  recent.push(s);
  if (recent.length > MAX) recent.shift();
  const line = JSON.stringify(s);
  console.log(`[matchstats] ${line}`);
  if (file) {
    try {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, line + "\n");
    } catch {
      /* best effort */
    }
  }
  return s;
}

export interface CardAggregate {
  inDeck: number;
  winsInDeck: number;
  deployedMatches: number;
  winsDeployed: number;
  deploys: number;
  unitDamage: number;
  structureDamage: number;
  kills: number;
}

/** Per-card aggregate over recorded matches, optionally filtered by content version / mode. */
export function aggregate(filter: { content?: string; mode?: string } = {}) {
  const rows = recent.filter((s) => (!filter.content || s.content === filter.content) && (!filter.mode || s.mode === filter.mode));
  const cards: Record<string, CardAggregate> = {};
  const reasons: Record<string, number> = {};
  let duration = 0;
  for (const s of rows) {
    reasons[s.reason] = (reasons[s.reason] ?? 0) + 1;
    duration += s.durationS;
    s.players.forEach((p, slot) => {
      const won = s.winner === slot;
      for (const id of new Set(p.deck)) {
        const c = (cards[id] ??= { inDeck: 0, winsInDeck: 0, deployedMatches: 0, winsDeployed: 0, deploys: 0, unitDamage: 0, structureDamage: 0, kills: 0 });
        c.inDeck++;
        if (won) c.winsInDeck++;
      }
      for (const [id, n] of Object.entries(p.deployed)) {
        const c = (cards[id] ??= { inDeck: 0, winsInDeck: 0, deployedMatches: 0, winsDeployed: 0, deploys: 0, unitDamage: 0, structureDamage: 0, kills: 0 });
        c.deployedMatches++;
        if (won) c.winsDeployed++;
        c.deploys += n;
      }
      for (const [k, rec] of [["unitDamage", p.unitDamage], ["structureDamage", p.structureDamage], ["kills", p.kills]] as const)
        for (const [id, n] of Object.entries(rec)) {
          const c = (cards[id] ??= { inDeck: 0, winsInDeck: 0, deployedMatches: 0, winsDeployed: 0, deploys: 0, unitDamage: 0, structureDamage: 0, kills: 0 });
          c[k] += n;
        }
    });
  }
  const table = Object.entries(cards)
    .map(([id, c]) => ({
      id,
      ...c,
      winRateDeployed: c.deployedMatches ? +(c.winsDeployed / c.deployedMatches).toFixed(3) : null,
      dmgPerDeploy: c.deploys ? Math.round((c.unitDamage + c.structureDamage) / c.deploys) : null,
      towerDmgPerDeploy: c.deploys ? Math.round(c.structureDamage / c.deploys) : null,
    }))
    .sort((a, b) => b.deploys - a.deploys);
  return { matches: rows.length, avgDurationS: rows.length ? Math.round(duration / rows.length) : 0, reasons, cards: table };
}

export function recentMatches(n = 20) {
  return recent.slice(-n).reverse();
}
