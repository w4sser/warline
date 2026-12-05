/**
 * Match statistics for balancing (owner request 2026-12-04).
 * One anonymous summary per finished match: mode, decks, winner/reason, duration and per-card
 * deploys, damage and kills. Kept in memory (last MAX matches), appended to a JSONL file when
 * WARLINE_STATS_FILE is set, and logged as one `[matchstats]` line so hosting logs keep a copy.
 * When SUPABASE_URL + SUPABASE_SERVICE_KEY are set, each summary is also inserted into the
 * Supabase table `matches` (see docs/ops/SUPABASE.md) and the newest MAX rows are loaded on boot,
 * so stats survive deploys. Plain fetch to PostgREST: no extra dependency.
 * Players: the self-chosen display name and an anonymous random per-device id (owner request
 * 2026-12-04: unique players with names). No accounts, emails, IPs or room codes.
 */
import { SB_URL, sbHeaders, supabaseEnabled } from "./supabase.ts";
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
  /** Tempo test preset (absent = standard, older summaries). */
  tempo?: string;
  /** Seconds from battle start to the first damage dealt. */
  firstContactS?: number | null;
  players: {
    /** Anonymous per-device id (absent for bots / old clients). */
    playerId?: string;
    name?: string;
    bot?: boolean;
    deck: string[];
    deployed: Record<string, number>;
    unitDamage: Record<string, number>;
    structureDamage: Record<string, number>;
    kills: Record<string, number>;
    /** Seconds from battle start to each counted deploy (tempo telemetry). */
    deployTimesS?: number[];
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

export const statsBackend = supabaseEnabled ? "supabase" : file ? "file" : "memory";

async function sbInsert(s: MatchSummary) {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/matches`, {
      method: "POST",
      headers: { ...sbHeaders(), Prefer: "return=minimal" },
      body: JSON.stringify({ at: s.at, content: s.content, mode: s.mode, winner: s.winner, reason: s.reason, duration_s: s.durationS, summary: s }),
    });
    if (!r.ok) console.warn(`[stats] supabase insert ${r.status}: ${await r.text()}`);
  } catch (err) {
    console.warn("[stats] supabase insert failed", err);
  }
}

/** Load the newest MAX summaries from Supabase into memory (called once at boot). */
export async function loadPersistedStats() {
  if (statsBackend !== "supabase") return;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/matches?select=summary&order=at.desc&limit=${MAX}`, { headers: sbHeaders() });
    if (!r.ok) return console.warn(`[stats] supabase load ${r.status}: ${await r.text()}`);
    const rows = (await r.json()) as { summary: MatchSummary }[];
    const have = new Set(recent.map((s) => s.at));
    recent.unshift(...rows.reverse().map((x) => x.summary).filter((s) => !have.has(s.at)));
    recent.splice(0, Math.max(0, recent.length - MAX));
    console.log(`[stats] loaded ${rows.length} matches from supabase`);
  } catch (err) {
    console.warn("[stats] supabase load failed", err);
  }
}

const round = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v)]));

export function recordMatch(m: Match, mode: "bot" | "pvp", botLevel?: string, who: ({ id?: string; name: string; bot: boolean } | undefined)[] = []): MatchSummary | null {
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
    tempo: m.config.tempo ?? "standard",
    firstContactS: m.stats.firstHitTick === null ? null : Math.round(((m.stats.firstHitTick - m.stats.regulationStartTick) / 20) * 10) / 10,
    players: ([0, 1] as const).map((slot) => ({
      ...(who[slot]?.id ? { playerId: who[slot]!.id } : {}),
      ...(who[slot] ? { name: who[slot]!.name.slice(0, 24), bot: who[slot]!.bot } : {}),
      deck: m.config.decks[slot].slice(),
      deployed: { ...m.stats.deployed[slot] },
      unitDamage: round(m.stats.unitDamage[slot]),
      structureDamage: round(m.stats.structureDamage[slot]),
      kills: { ...m.stats.kills[slot] },
      deployTimesS: m.stats.deployTicks[slot].map((t) => Math.round(((t - m.stats.regulationStartTick) / 20) * 10) / 10),
      outpostsLost: m.structures.filter((x) => x.owner === slot && x.kind === "outpost" && x.hp <= 0).length,
      hqLost: m.structures.some((x) => x.owner === slot && x.kind === "hq" && x.hp <= 0),
    })),
  };
  recent.push(s);
  if (recent.length > MAX) recent.shift();
  const line = JSON.stringify(s);
  console.log(`[matchstats] ${line}`);
  if (statsBackend === "supabase") void sbInsert(s);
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

/** Matches per UTC day (all content versions), newest first — a rough "how many play" signal. */
export function activity(days = 14) {
  const per: Record<string, { bot: number; pvp: number }> = {};
  for (const s of recent) {
    const d = s.at.slice(0, 10);
    (per[d] ??= { bot: 0, pvp: 0 })[s.mode]++;
  }
  return Object.entries(per)
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, days)
    .map(([day, c]) => ({ day, ...c }));
}

export function recentMatches(n = 20) {
  return recent.slice(-n).reverse();
}
