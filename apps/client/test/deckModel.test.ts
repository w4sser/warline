import { describe, expect, it } from "vitest";
import { CARDS, CARD_BALANCE, STARTER_DECKS } from "@warline/content";
import { averageSupply, coverage, defaultStore, filterCards, formatAverage, loadStore, replaceCard, sanitizeStore, saveStore, STORE_KEY, type StorageLike } from "../src/decks/deckModel.ts";

const mem = (init: Record<string, string> = {}): StorageLike & { data: Record<string, string> } => {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

describe("deck model", () => {
  it("average Supply is computed from shared content (sum / 8), one decimal", () => {
    expect(formatAverage(averageSupply(STARTER_DECKS.combinedArms))).toMatch(/^\d\.\d$/);
    const d = ["strv121", "rifle", "antiarmor", "jeep", "bunker", "mines", "gepard", "coverfire"];
    expect(averageSupply(d)).toBeCloseTo((5 + 2 + 3 + 2 + 3 + 2 + 4 + 2) / 8, 9);
  });
  it("replacement: valid swap commits, duplicates/unknown/same/bad slot are rejected without mutating", () => {
    const d = [...STARTER_DECKS.combinedArms];
    const copy = [...d];
    const notIn = CARDS.find((c) => !d.includes(c.id))!.id;
    const r = replaceCard(d, 0, notIn);
    expect(r.ok && r.deck[0]).toBe(notIn);
    expect(d).toEqual(copy);
    expect(replaceCard(d, 0, d[1]!)).toEqual({ ok: false, reason: "duplicate" });
    expect(replaceCard(d, 0, d[0]!)).toEqual({ ok: false, reason: "same_card" });
    expect(replaceCard(d, 0, "tiger1")).toEqual({ ok: false, reason: "unknown_card" });
    expect(replaceCard(d, 8, notIn)).toEqual({ ok: false, reason: "bad_slot" });
  });
  it("coverage comes from authored weapon/sortie data", () => {
    expect(coverage(["gepard"]).air).toBe(true);
    expect(coverage(["draken"]).air).toBe(true);
    expect(coverage(["rifle", "jeep"]).air).toBe(false);
    expect(coverage(["antiarmor"]).armor).toBe(true);
    expect(coverage(["mines"]).armor).toBe(true);
    expect(coverage(["rifle", "jeep", "coverfire"]).armor).toBe(false);
  });
  it("search, category filter, supply sort, empty result", () => {
    expect(filterCards(CARDS, { query: "drak", category: "all", sort: "catalog" }).map((c) => c.id)).toEqual(["draken"]);
    expect(filterCards(CARDS, { query: "", category: "boost", sort: "catalog" }).every((c) => c.category === "boost")).toBe(true);
    const s = filterCards(CARDS, { query: "", category: "all", sort: "supply" });
    const cost = (id: string) => CARD_BALANCE[id]!.supply;
    for (let i = 1; i < s.length; i++) expect(cost(s[i - 1]!.id)).toBeLessThanOrEqual(cost(s[i]!.id));
    expect(filterCards(CARDS, { query: "zzz", category: "all", sort: "catalog" })).toEqual([]);
  });
  it("persistence: round trip, corrupt data recovers with a message, removed card IDs reset only that deck", () => {
    const st = mem();
    const s = defaultStore();
    s.activeDeckId = "counterTempo";
    expect(saveStore(st, s)).toBe(true);
    expect(loadStore(st).store.activeDeckId).toBe("counterTempo");
    const bad = mem({ [STORE_KEY]: "{not json" });
    const r = loadStore(bad);
    expect(r.recovered.length).toBe(1);
    expect(r.store).toEqual(defaultStore());
    const removed = defaultStore();
    removed.decks.custom = ["strv121", "rifle", "antiarmor", "jeep", "bunker", "mines", "gepard", "tiger1"];
    const r2 = sanitizeStore(JSON.parse(JSON.stringify(removed)));
    expect(r2.recovered).toEqual(["My Deck"]);
    expect(r2.store.decks.custom).toEqual(defaultStore().decks.custom);
  });
  it("migrates the v1 menu keys", () => {
    const custom = ["strv121", "rifle", "antiarmor", "jeep", "bunker", "mines", "gepard", "draken"];
    const st = mem({ "warline.deckChoice": JSON.stringify("custom"), "warline.customDeck": JSON.stringify(custom) });
    const { store } = loadStore(st);
    expect(store.activeDeckId).toBe("custom");
    expect(store.decks.custom).toEqual(custom);
  });
  it("a failing storage write reports failure (UI keeps last saved deck, never claims success)", () => {
    const st: StorageLike = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
    expect(saveStore(st, defaultStore())).toBe(false);
  });
});
