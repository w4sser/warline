/**
 * Deck model: pure functions (unit-tested) + versioned local persistence. Gameplay legality comes
 * from the shared content validator; the server re-validates every deck at room entry.
 */
import { CARDS, CARD_BALANCE, DECK_SIZE, MINES, SORTIES, STARTER_DECKS, WEAPONS, validateDeck, type CardDef } from "@warline/content";

export type DeckId = "starter" | "combinedArms" | "counterTempo" | "custom";
export const DECK_IDS: readonly DeckId[] = ["starter", "combinedArms", "counterTempo", "custom"];
export const DECK_NAMES: Record<DeckId, string> = { starter: "Starter", combinedArms: "Combined Arms", counterTempo: "Counter & Tempo", custom: "My Deck" };
/** Local FTUE starter (owner decision 2026-12-03, matches profile STARTER_CARDS). */
export const STARTER_SET = ["strv121", "rifle", "antiarmor", "jeep", "bunker", "mines", "gepard", "coverfire"] as const;
export const DECK_TEMPLATES: Record<DeckId, readonly string[]> = {
  starter: STARTER_SET,
  combinedArms: STARTER_DECKS.combinedArms,
  counterTempo: STARTER_DECKS.counterTempo,
  custom: STARTER_SET,
};

export type BattleMode = "bot" | "private";
export interface DeckStoreV2 {
  schemaVersion: 2;
  activeDeckId: DeckId;
  decks: Record<DeckId, string[]>;
  lastMode: BattleMode;
}

export function defaultStore(): DeckStoreV2 {
  return { schemaVersion: 2, activeDeckId: "starter", decks: Object.fromEntries(DECK_IDS.map((id) => [id, [...DECK_TEMPLATES[id]]])) as Record<DeckId, string[]>, lastMode: "bot" };
}

/** Sanitise whatever was stored (missing, malformed, outdated, removed card IDs) → valid store + messages. */
export function sanitizeStore(raw: unknown, legacy?: { choice?: unknown; custom?: unknown }): { store: DeckStoreV2; recovered: string[] } {
  const store = defaultStore();
  const recovered: string[] = [];
  const r = raw as Partial<DeckStoreV2> | null;
  if (r && r.schemaVersion === 2 && r.decks && typeof r.decks === "object") {
    for (const id of DECK_IDS) {
      const d = (r.decks as Record<string, unknown>)[id];
      if (d === undefined) continue;
      if (validateDeck(d)) store.decks[id] = [...(d as string[])];
      else recovered.push(DECK_NAMES[id]);
    }
    if (typeof r.activeDeckId === "string" && (DECK_IDS as readonly string[]).includes(r.activeDeckId)) store.activeDeckId = r.activeDeckId as DeckId;
    if (r.lastMode === "bot" || r.lastMode === "private") store.lastMode = r.lastMode;
  } else if (raw !== null && raw !== undefined) {
    recovered.push("saved decks");
  } else if (legacy) {
    // Migrate the v1 menu keys (warline.deckChoice / warline.customDeck).
    if (validateDeck(legacy.custom)) store.decks.custom = [...(legacy.custom as string[])];
    if (typeof legacy.choice === "string" && (DECK_IDS as readonly string[]).includes(legacy.choice)) store.activeDeckId = legacy.choice as DeckId;
  }
  return { store, recovered };
}

export type ReplaceResult = { ok: true; deck: string[] } | { ok: false; reason: "duplicate" | "unknown_card" | "bad_slot" | "same_card" | "invalid" };
/** The single replacement transaction used by both slot-first and library-first flows. Atomic. */
export function replaceCard(deck: readonly string[], slot: number, cardId: string): ReplaceResult {
  if (!Number.isInteger(slot) || slot < 0 || slot >= deck.length) return { ok: false, reason: "bad_slot" };
  if (!CARDS.some((c) => c.id === cardId)) return { ok: false, reason: "unknown_card" };
  if (deck[slot] === cardId) return { ok: false, reason: "same_card" };
  if (deck.includes(cardId)) return { ok: false, reason: "duplicate" };
  const next = [...deck];
  next[slot] = cardId;
  return validateDeck(next) ? { ok: true, deck: next } : { ok: false, reason: "invalid" };
}

export function averageSupply(deck: readonly string[]): number {
  const total = deck.reduce((a, c) => a + (CARD_BALANCE[c]?.supply ?? 0), 0);
  return deck.length ? total / DECK_SIZE : 0;
}
export const formatAverage = (n: number) => n.toFixed(1);

/**
 * Coverage from authored gameplay data (not names): anti-air = a unit weapon with air damage or an
 * interception sortie; anti-armor = a weapon doing ≥150 vs armor, or vehicle mines.
 */
export function coversAir(cardId: string): boolean {
  return ((WEAPONS[cardId]?.damage as Record<string, number | undefined> | undefined)?.air ?? 0) > 0 || SORTIES[cardId]?.role === "intercept";
}
export function coversArmor(cardId: string): boolean {
  return ((WEAPONS[cardId]?.damage as Record<string, number | undefined> | undefined)?.armor ?? 0) >= 150 || (cardId === "mines" && MINES.damage > 0);
}
export function coverage(deck: readonly string[]): { air: boolean; armor: boolean } {
  return { air: deck.some(coversAir), armor: deck.some(coversArmor) };
}

export type CategoryFilter = "all" | CardDef["category"];
export type SortMode = "catalog" | "supply";
export function filterCards(cards: readonly CardDef[], q: { query: string; category: CategoryFilter; sort: SortMode }): CardDef[] {
  const needle = q.query.trim().toLowerCase();
  const out = cards.filter((c) => (q.category === "all" || c.category === q.category) && (!needle || c.name.toLowerCase().includes(needle)));
  if (q.sort === "supply") out.sort((a, b) => (CARD_BALANCE[a.id]?.supply ?? 0) - (CARD_BALANCE[b.id]?.supply ?? 0) || cards.indexOf(a) - cards.indexOf(b));
  return out;
}

export const STORE_KEY = "warline.decks.v2";
export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}
export function loadStore(storage: StorageLike | null): { store: DeckStoreV2; recovered: string[] } {
  if (!storage) return { store: defaultStore(), recovered: [] };
  let raw: unknown = null;
  try {
    const s = storage.getItem(STORE_KEY);
    raw = s === null ? null : JSON.parse(s);
  } catch {
    raw = "corrupt";
  }
  let legacy: { choice?: unknown; custom?: unknown } | undefined;
  if (raw === null) {
    try {
      legacy = { choice: JSON.parse(storage.getItem("warline.deckChoice") ?? "null"), custom: JSON.parse(storage.getItem("warline.customDeck") ?? "null") };
    } catch {
      legacy = undefined;
    }
  }
  return sanitizeStore(raw, legacy);
}
export function saveStore(storage: StorageLike | null, store: DeckStoreV2): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
