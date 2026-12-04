/**
 * Local player profile (owner request: FTUE ramp + collection). Stored on this device only; a
 * server-side account comes later (anti-cheat, device switch) — see docs/DECISIONS.md.
 */
import { useSyncExternalStore } from "react";

export type BotLevel = "easy" | "normal" | "hard";
export interface Profile {
  v: 1;
  /** Progress points: win 2, loss/draw 1 (any mode). Drives card unlocks. */
  points: number;
  matches: number;
  wins: number;
  botWins: number;
  unlocked: string[];
  /** Cards unlocked but not yet opened in the Collection (shows a "NEW" badge). */
  fresh: string[];
  /** Results already counted (resultId) so reconnects/rerenders never double count. */
  counted: string[];
  unlockAll?: boolean;
}

export const STARTER_CARDS = ["strv121", "rifle", "antiarmor", "jeep", "bunker", "mines", "gepard", "coverfire"];
/** Owner test cards granted to every profile (incl. existing saves) until they get a place on the track. */
export const GRANTED_CARDS = ["tiger2", "strb90", "rbs70", "hkp4", "mg58"];
/** Unlock track: points needed → card. */
export const UNLOCK_TRACK: { at: number; cardId: string }[] = [
  { at: 2, cardId: "strf9040" },
  { at: 4, cardId: "barrage" },
  { at: 6, cardId: "hind" },
  { at: 9, cardId: "viggen" },
  { at: 12, cardId: "draken" },
];

const KEY = "warline.profile";
const fresh = (): Profile => ({ v: 1, points: 0, matches: 0, wins: 0, botWins: 0, unlocked: [...STARTER_CARDS, ...GRANTED_CARDS], fresh: [], counted: [] });

function read(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as Profile | null;
    if (p && p.v === 1 && Array.isArray(p.unlocked)) {
      for (const id of GRANTED_CARDS) if (!p.unlocked.includes(id)) p.unlocked.push(id);
      return p;
    }
  } catch {
    /* fall through */
  }
  return fresh();
}

let current = read();
const subs = new Set<() => void>();
function save(p: Profile) {
  current = p;
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode: in-memory only */
  }
  for (const s of subs) s();
}

export function useProfile(): Profile {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => current,
  );
}
export const getProfile = () => current;

export function isUnlocked(p: Profile, cardId: string) {
  return !!p.unlockAll || p.unlocked.includes(cardId);
}

/** Records a finished match once; returns cards unlocked by it. */
export function recordResult(resultId: string, outcome: "win" | "loss" | "draw", vsBot: boolean): string[] {
  const p = current;
  if (!resultId || p.counted.includes(resultId)) return [];
  const points = p.points + (outcome === "win" ? 2 : 1);
  const newly = UNLOCK_TRACK.filter((u) => u.at <= points && !p.unlocked.includes(u.cardId)).map((u) => u.cardId);
  save({
    ...p,
    points,
    matches: p.matches + 1,
    wins: p.wins + (outcome === "win" ? 1 : 0),
    botWins: p.botWins + (outcome === "win" && vsBot ? 1 : 0),
    unlocked: [...p.unlocked, ...newly],
    fresh: [...p.fresh, ...newly],
    counted: [...p.counted.slice(-50), resultId],
  });
  return newly;
}

export function markSeen(cardId: string) {
  if (current.fresh.includes(cardId)) save({ ...current, fresh: current.fresh.filter((c) => c !== cardId) });
}
export function setUnlockAll(on: boolean) {
  save({ ...current, unlockAll: on });
}

/** FTUE ramp: first bot wins come easy, then the bot grows up. */
export function autoBotLevel(p: Profile): BotLevel {
  return p.botWins < 2 ? "easy" : p.botWins < 5 ? "normal" : "hard";
}
export function nextUnlock(p: Profile) {
  return UNLOCK_TRACK.find((u) => !p.unlocked.includes(u.cardId)) ?? null;
}
