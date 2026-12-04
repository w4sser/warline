/**
 * Headless balance lab: bot vs bot full matches on the authoritative simulation.
 * Usage: npx tsx tools/balance-lab.ts [matches=20]
 * Bots find dominant/broken patterns and pacing problems; they do NOT establish fun.
 */
import { ARENA, STARTER_DECKS, forwardSign, type Slot } from "@warline/content";
import { createMatch, privateView, publicView, runReplay, setReady, step, submitCommand } from "@warline/simulation";
import { BotCommander } from "../apps/server/src/bot.ts";

const N = Number(process.argv[2] ?? 20);
const rows: Record<string, unknown>[] = [];
const tickTimes: number[] = [];
let mismatches = 0;
let totalStuck = 0;
/** Where unit shots happen: shooter depth into the enemy half (m), and how many go across the river. */
const shotDepth = new Map<number, number>();
let shots = 0, acrossRiver = 0, atStructures = 0;
// Each seed is played twice with the decks swapped between seats (true seat-order control).
for (let i = 0; i < N * 2; i++) {
  const seed = 1000 + Math.floor(i / 2);
  const caSlot = i % 2;
  const decks: [string[], string[]] = caSlot === 0 ? [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] : [[...STARTER_DECKS.counterTempo], [...STARTER_DECKS.combinedArms]];
  const m = createMatch({ matchId: `lab-${seed}`, seed, decks });
  // Bot RNG seeds follow the DECK, so a seat swap swaps everything except the seat itself.
  const [sCA, sCT] = [seed, seed + 7];
  const bots = caSlot === 0 ? [new BotCommander(0, sCA, 24), new BotCommander(1, sCT, 24)] : [new BotCommander(0, sCT, 24), new BotCommander(1, sCA, 24)];
  setReady(m, 0);
  setReady(m, 1);
  let deploys = [0, 0];
  let peak = 0;
  // Stuck detector: a ground unit in state "moving" that has not moved for 10 s.
  const still = new Map<number, number>();
  const lastPos = new Map<number, string>();
  let stuckUnits = 0;
  while (m.phase !== "ended" && m.tick < 20 * 60 * 6) {
    for (const b of bots) {
      const cmd = b.decide(publicView(m), privateView(m, b.slot));
      if (cmd) submitCommand(m, b.slot as Slot, { type: "deploy", commandId: cmd.commandId, cardId: cmd.cardId, x: cmd.x, z: cmd.z });
    }
    const t0 = performance.now();
    step(m);
    for (const e of m.entities.values()) {
      if (e.kind !== "ground" || e.shotTick !== m.tick) continue;
      const d = Math.round(e.z * forwardSign(e.owner));
      shotDepth.set(d, (shotDepth.get(d) ?? 0) + 1);
      shots++;
      if (e.aim?.kind === "structure") atStructures++;
      else if (e.aimZ !== undefined && Math.sign(e.aimZ) !== Math.sign(e.z)) acrossRiver++;
    }
    tickTimes.push(performance.now() - t0);
    for (const a of m.acks) if (a.status === "accepted") deploys[a.slot]!++;
    peak = Math.max(peak, m.entities.size);
    for (const e of m.entities.values()) {
      if (e.kind !== "ground") continue;
      const key = `${e.x},${e.z}`;
      const n = lastPos.get(e.id) === key && e.state === "moving" ? (still.get(e.id) ?? 0) + 1 : 0;
      still.set(e.id, n);
      lastPos.set(e.id, key);
      if (n === 200) { stuckUnits++; console.error(`NEAR ${[...m.entities.values()].filter(o=>o!==e&&Math.hypot(o.x-e.x,o.z-e.z)<3).map(o=>`${o.cardId}#${o.id}/${o.owner}(${o.x.toFixed(2)},${o.z.toFixed(2)}) ${o.state}`).join(" ")}`); console.error(`STUCK seed=${seed} ${e.cardId}#${e.id} owner=${e.owner} at (${e.x.toFixed(2)},${e.z.toFixed(2)}) wp=${JSON.stringify(e.waypoints)} tick=${m.tick}`); }
    }
  }
  totalStuck += stuckUnits;
  const r = runReplay(m.replay, m.tick);
  if (r.mismatches.length) mismatches++;
  rows.push({ seed, caSlot, caWon: m.result?.winner === caSlot ? 1 : m.result?.winner === null ? 0.5 : 0, winner: m.result?.winner ?? "none", reason: m.result?.reason, seconds: Math.round(m.tick / 20), outposts: m.players.map((p) => p.outpostsDestroyed).join("-"), hq: m.structures.filter((s) => s.kind === "hq").map((s) => Math.round(s.hp)).join("/"), deploys: deploys.join("-"), peakEntities: peak, stuck: stuckUnits });
}
console.table(rows);
const reasons = rows.reduce<Record<string, number>>((a, r) => ((a[String(r.reason)] = (a[String(r.reason)] ?? 0) + 1), a), {});
const wins = rows.reduce<Record<string, number>>((a, r) => ((a[String(r.winner)] = (a[String(r.winner)] ?? 0) + 1), a), {});
const s = tickTimes.sort((a, b) => a - b);
const caWins = rows.reduce((a, r) => a + Number(r.caWon), 0);
console.log("reasons", reasons, "winners(slot)", wins, `Combined Arms score ${caWins}/${rows.length}`);
console.log(`sim tick ms p50=${s[Math.floor(s.length * 0.5)]!.toFixed(3)} p95=${s[Math.floor(s.length * 0.95)]!.toFixed(3)} max=${s[s.length - 1]!.toFixed(2)}  replay mismatches=${mismatches}/${N * 2}  stuck units (≥10 s frozen while moving)=${totalStuck}`);

const hist = [...shotDepth.entries()].sort((a, b) => a[0] - b[0]).map(([d, n]) => `${d >= 0 ? "+" : ""}${d}:${Math.round((100 * n) / shots)}%`).join(" ");
console.log(`unit shots by shooter depth (m into enemy half; river at 0, enemy outposts at +${ARENA.outpost.z}): ${hist}`);
console.log(`shots across the river ${Math.round((100 * acrossRiver) / shots)}%  at structures ${Math.round((100 * atStructures) / shots)}%`);
