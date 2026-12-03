/** Collection codex integrity: every card has a sourced entry and valid matchup references. */
import { describe, expect, it } from "vitest";
import { CARDS, CODEX } from "@warline/content";

const ids = new Set(CARDS.map((c) => c.id));
describe("codex", () => {
  it("every card has an entry with history, facts and at least one https source", () => {
    for (const c of CARDS) {
      const e = CODEX[c.id];
      expect(e, c.id).toBeTruthy();
      expect(e!.history.length).toBeGreaterThan(80);
      expect(e!.facts.length).toBeGreaterThanOrEqual(2);
      expect(e!.sources.length).toBeGreaterThanOrEqual(1);
      for (const s of e!.sources) expect(s.url).toMatch(/^https:\/\//);
    }
  });
  it("pairs-with references real cards; matchup lists use card ids or capitalised labels", () => {
    for (const [id, e] of Object.entries(CODEX)) {
      for (const p of e.pairsWith) expect(ids.has(p.cardId), `${id} pairs ${p.cardId}`).toBe(true);
      for (const x of [...e.strongVs, ...e.weakVs]) expect(ids.has(x) || /^[A-Z]/.test(x), `${id} ${x}`).toBe(true);
      expect(e.strongVs.filter((x) => e.weakVs.includes(x)), `${id} contradicts itself`).toEqual([]);
    }
  });
});
