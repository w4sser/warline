import { createMatch, forfeit, setReady, step, submitCommand, checksum, type Match } from "./match.ts";
import type { ReplayRecord } from "./types.ts";

/**
 * Re-run a replay. Inputs recorded at tick T were applied during step T (commands) or
 * before step T+1 (ready/forfeit, which are applied between steps by the room).
 */
export function runReplay(rec: ReplayRecord, untilTick: number): { match: Match; mismatches: { tick: number; expected: number; actual: number }[] } {
  const m = createMatch({ matchId: rec.header.matchId, seed: rec.header.seed, decks: rec.header.decks, ...(rec.header.timing ? { timing: rec.header.timing } : {}), ...(rec.header.tempo ? { tempo: rec.header.tempo } : {}) });
  const expected = new Map(rec.checksums.map((c) => [c.tick, c.value]));
  const mismatches: { tick: number; expected: number; actual: number }[] = [];
  let i = 0;
  while (m.tick < untilTick) {
    // Between-step inputs recorded at the current tick.
    while (i < rec.inputs.length && rec.inputs[i]!.tick === m.tick && rec.inputs[i]!.kind !== "command") {
      const inp = rec.inputs[i++]!;
      if (inp.kind === "ready") setReady(m, inp.slot);
      else if (inp.kind === "forfeit") forfeit(m, inp.slot);
    }
    // Commands applied during the next step carry tick m.tick + 1.
    let j = i;
    while (j < rec.inputs.length && rec.inputs[j]!.tick === m.tick + 1 && rec.inputs[j]!.kind === "command") {
      const inp = rec.inputs[j++]!;
      if (inp.kind === "command") submitCommand(m, inp.slot, inp.command);
    }
    i = j;
    step(m);
    const exp = expected.get(m.tick);
    if (exp !== undefined) {
      const act = checksum(m);
      if (act !== exp) mismatches.push({ tick: m.tick, expected: exp, actual: act });
    }
    if (m.phase === "ended") break;
  }
  return { match: m, mismatches };
}
