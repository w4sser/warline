/**
 * Elo ratings for PvP (owner 2026-12-05). Players are anonymous per-device ids (no accounts):
 * everyone starts at 1000; only finished PvP matches between two different human ids count.
 * Stored in Supabase `ratings` when configured, otherwise in memory (dev/tests).
 */
import { sbHeaders, sbRest, supabaseEnabled } from "./supabase.ts";

export const START_RATING = 1000;
/** Owner 2026-12-05: bot battles are rated too. Each bot level is a fixed-rating opponent that never moves. */
export const BOT_RATING: Record<"easy" | "normal" | "hard", number> = { easy: 700, normal: 900, hard: 1100 };
/** Bot games move a rating half as much as PvP, so the ladder still mostly reflects real opponents. */
export const BOT_K_SCALE = 0.5;
/** Larger K while a player is new so the ladder settles fast. */
export const kFactor = (games: number) => (games < 10 ? 40 : 24);

export interface RatingRow {
  player_id: string;
  name: string;
  rating: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}
export interface RatingChange {
  playerId: string;
  before: number;
  after: number;
  delta: number;
}

const mem = new Map<string, RatingRow>();
const fresh = (id: string, name: string): RatingRow => ({ player_id: id, name, rating: START_RATING, games: 0, wins: 0, losses: 0, draws: 0 });

/** Pure Elo update. `score` is 1 for a win, 0.5 draw, 0 loss (from a's side). */
export function elo(a: number, b: number, score: number, kA: number, kB: number): [number, number] {
  const ea = 1 / (1 + 10 ** ((b - a) / 400));
  return [Math.round(a + kA * (score - ea)), Math.round(b + kB * (1 - score - (1 - ea)))];
}

async function load(ids: string[]): Promise<Map<string, RatingRow>> {
  const out = new Map<string, RatingRow>();
  if (!supabaseEnabled) {
    for (const id of ids) if (mem.has(id)) out.set(id, { ...mem.get(id)! });
    return out;
  }
  const r = await fetch(sbRest(`ratings?player_id=in.(${ids.map(encodeURIComponent).join(",")})`), { headers: sbHeaders() });
  if (!r.ok) throw new Error(`ratings load ${r.status}: ${await r.text()}`);
  for (const row of (await r.json()) as RatingRow[]) out.set(row.player_id, row);
  return out;
}

async function save(rows: RatingRow[]) {
  if (!supabaseEnabled) {
    for (const row of rows) mem.set(row.player_id, { ...row });
    return;
  }
  const r = await fetch(sbRest("ratings?on_conflict=player_id"), {
    method: "POST",
    headers: { ...sbHeaders(), Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows.map((x) => ({ ...x, updated_at: new Date().toISOString() }))),
  });
  if (!r.ok) throw new Error(`ratings save ${r.status}: ${await r.text()}`);
}

/** Apply one finished PvP match. `winner` is 0, 1 or null (draw). Returns the change per seat. */
export async function applyResult(
  a: { id: string; name: string },
  b: { id: string; name: string },
  winner: 0 | 1 | null,
): Promise<[RatingChange, RatingChange] | null> {
  if (a.id === b.id) return null; // same device on both seats: not a rated game
  const rows = await load([a.id, b.id]);
  const ra = { ...(rows.get(a.id) ?? fresh(a.id, a.name)), name: a.name.slice(0, 24) };
  const rb = { ...(rows.get(b.id) ?? fresh(b.id, b.name)), name: b.name.slice(0, 24) };
  const score = winner === 0 ? 1 : winner === 1 ? 0 : 0.5;
  const [na, nb] = elo(ra.rating, rb.rating, score, kFactor(ra.games), kFactor(rb.games));
  const before = [ra.rating, rb.rating];
  ra.rating = na;
  rb.rating = nb;
  ra.games++;
  rb.games++;
  if (winner === 0) (ra.wins++, rb.losses++);
  else if (winner === 1) (rb.wins++, ra.losses++);
  else (ra.draws++, rb.draws++);
  await save([ra, rb]);
  return [
    { playerId: a.id, before: before[0]!, after: na, delta: na - before[0]! },
    { playerId: b.id, before: before[1]!, after: nb, delta: nb - before[1]! },
  ];
}

/** Public row: the player id is the only "credential" a device has, so it is never sent out. */
/** A finished battle against a bot (fixed rating). `won`: true win, false loss, null draw. */
export async function applyBotResult(p: { id: string; name: string }, level: keyof typeof BOT_RATING, won: boolean | null): Promise<RatingChange> {
  const rows = await load([p.id]);
  const r = { ...(rows.get(p.id) ?? fresh(p.id, p.name)), name: p.name.slice(0, 24) };
  const score = won === true ? 1 : won === false ? 0 : 0.5;
  const before = r.rating;
  const ea = 1 / (1 + 10 ** ((BOT_RATING[level] - before) / 400));
  r.rating = Math.round(before + kFactor(r.games) * BOT_K_SCALE * (score - ea));
  r.games++;
  if (won === true) r.wins++;
  else if (won === false) r.losses++;
  else r.draws++;
  await save([r]);
  return { playerId: p.id, before, after: r.rating, delta: r.rating - before };
}

export interface LeaderboardEntry {
  rank: number;
  isMe: boolean;
  name: string;
  rating: number;
  games: number;
  wins: number;
  losses: number;
}

/** Top players by rating (ties: more games first). */
export async function leaderboard(limit = 50, meId?: string): Promise<LeaderboardEntry[]> {
  let rows: RatingRow[];
  if (!supabaseEnabled) rows = [...mem.values()];
  else {
    const r = await fetch(sbRest(`ratings?select=*&order=rating.desc,games.desc&limit=${limit}`), { headers: sbHeaders() });
    if (!r.ok) throw new Error(`leaderboard ${r.status}: ${await r.text()}`);
    rows = (await r.json()) as RatingRow[];
  }
  return rows
    .sort((x, y) => y.rating - x.rating || y.games - x.games)
    .slice(0, limit)
    .map((x, i) => ({ rank: i + 1, isMe: x.player_id === meId, name: x.name, rating: x.rating, games: x.games, wins: x.wins, losses: x.losses }));
}

/** One player's rating and rank (null if they never played a rated game). */
export async function ratingOf(id: string): Promise<(LeaderboardEntry & { draws: number }) | null> {
  const row = (await load([id])).get(id);
  if (!row) return null;
  let above: number;
  if (!supabaseEnabled) above = [...mem.values()].filter((x) => x.rating > row.rating).length;
  else {
    const r = await fetch(sbRest(`ratings?select=player_id&rating=gt.${row.rating}`), { method: "HEAD", headers: { ...sbHeaders(), Prefer: "count=exact" } });
    above = Number(r.headers.get("content-range")?.split("/")[1] ?? 0);
  }
  return { rank: above + 1, isMe: true, name: row.name, rating: row.rating, games: row.games, wins: row.wins, losses: row.losses, draws: row.draws };
}

/** Test helper. */
export function __resetRatings() {
  mem.clear();
}
