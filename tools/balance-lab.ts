/**
 * Headless balance lab: bot vs bot full matches on the authoritative simulation.
 * Usage: npx tsx tools/balance-lab.ts [matches=20]
 * Bots find dominant/broken patterns and pacing problems; they do NOT establish fun.
 */
import { STARTER_DECKS, type Slot } from "@warline/content";
import { createMatch, privateView, publicView, runReplay, setReady, step, submitCommand } from "@warline/simulation";
import { BotCommander } from "../apps/server/src/bot.ts";

const N = Number(process.argv[2] ?? 20);
const rows: Record<string, unknown>[] = [];
const tickTimes: number[] = [];
let mismatches = 0;
for (let i = 0; i < N; i++) {
  const seed = 1000 + i;
  const decks: [string[], string[]] = i % 2 ? [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] : [[...STARTER_DECKS.counterTempo], [...STARTER_DECKS.combinedArms]];
  const m = createMatch({ matchId: `lab-${seed}`, seed, decks });
  const bots = [new BotCommander(0, seed, 24), new BotCommander(1, seed + 7, 24)];
  setReady(m, 0);
  setReady(m, 1);
  let deploys = [0, 0];
  let peak = 0;
  while (m.phase !== "ended" && m.tick < 20 * 60 * 6) {
    for (const b of bots) {
      const cmd = b.decide(publicView(m), privateView(m, b.slot));
      if (cmd) submitCommand(m, b.slot as Slot, { type: "deploy", commandId: cmd.commandId, cardId: cmd.cardId, x: cmd.x, z: cmd.z });
    }
    const t0 = performance.now();
    step(m);
    tickTimes.push(performance.now() - t0);
    for (const a of m.acks) if (a.status === "accepted") deploys[a.slot]!++;
    peak = Math.max(peak, m.entities.size);
  }
  const r = runReplay(m.replay, m.tick);
  if (r.mismatches.length) mismatches++;
  rows.push({ seed, deckA: decks[0] === decks[0] && i % 2 ? "CA" : "CT", winner: m.result?.winner ?? "none", reason: m.result?.reason, seconds: Math.round(m.tick / 20), outposts: m.players.map((p) => p.outpostsDestroyed).join("-"), hq: m.structures.filter((s) => s.kind === "hq").map((s) => Math.round(s.hp)).join("/"), deploys: deploys.join("-"), peakEntities: peak });
}
console.table(rows);
const reasons = rows.reduce<Record<string, number>>((a, r) => ((a[String(r.reason)] = (a[String(r.reason)] ?? 0) + 1), a), {});
const wins = rows.reduce<Record<string, number>>((a, r) => ((a[String(r.winner)] = (a[String(r.winner)] ?? 0) + 1), a), {});
const s = tickTimes.sort((a, b) => a - b);
console.log("reasons", reasons, "winners(slot)", wins);
console.log(`sim tick ms p50=${s[Math.floor(s.length * 0.5)]!.toFixed(3)} p95=${s[Math.floor(s.length * 0.95)]!.toFixed(3)} max=${s[s.length - 1]!.toFixed(2)}  replay mismatches=${mismatches}/${N}`);
