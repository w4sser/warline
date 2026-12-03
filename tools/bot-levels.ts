/** How strong is each bot level? Normal bot (proxy player) vs each level, seat-swapped. */
import { STARTER_DECKS, type Slot } from "@warline/content";
import { createMatch, privateView, publicView, setReady, step, submitCommand } from "@warline/simulation";
import { BotCommander, type BotLevel } from "../apps/server/src/bot.ts";
const N = Number(process.argv[2] ?? 40);
for (const level of ["easy", "normal", "hard"] as BotLevel[]) {
  let won = 0, towers = 0;
  for (let i = 0; i < N; i++) {
    const player: Slot = (i % 2) as Slot;
    const m = createMatch({ matchId: `l${i}`, seed: 500 + i, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
    setReady(m, 0); setReady(m, 1);
    const bots = [0, 1].map((s) => new BotCommander(s as Slot, 900 + i * 7 + s, 30, s === player ? "normal" : level));
    while (m.phase !== "ended") {
      for (const b of bots) { const c = b.decide(publicView(m), privateView(m, b.slot)); if (c) submitCommand(m, b.slot, { type: "deploy", ...c }); }
      step(m);
    }
    if (m.result?.winner === player) won++;
    towers += m.players[player].outpostsDestroyed;
  }
  console.log(`${level.padEnd(6)} player(normal bot) wins ${Math.round((100 * won) / N)}%  outposts/match ${(towers / N).toFixed(2)}`);
}
