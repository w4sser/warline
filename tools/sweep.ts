import { STRUCTURE_HP, STARTER_DECKS, type Slot } from "@warline/content";
import { createMatch, privateView, publicView, setReady, step, submitCommand } from "@warline/simulation";
import { BotCommander } from "../apps/server/src/bot.ts";
import { rates } from "./scenarios.ts";
function lab(n: number) {
  const reasons: Record<string, number> = {};
  let ca = 0;
  for (let i = 0; i < n * 2; i++) {
    const seed = 1000 + (i >> 1), caSlot = i % 2;
    const decks: [string[], string[]] = caSlot === 0 ? [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] : [[...STARTER_DECKS.counterTempo], [...STARTER_DECKS.combinedArms]];
    const m = createMatch({ matchId: "l" + i, seed, decks });
    const bots = [new BotCommander(0, seed, 24), new BotCommander(1, seed + 7, 24)];
    setReady(m, 0); setReady(m, 1);
    while (m.phase !== "ended") { for (const b of bots) { const c = b.decide(publicView(m), privateView(m, b.slot)); if (c) submitCommand(m, b.slot as Slot, { type: "deploy", ...c }); } step(m); }
    reasons[m.result!.reason] = (reasons[m.result!.reason] ?? 0) + 1;
    if (m.result?.winner === caSlot) ca++;
  }
  return { ...reasons, ca: `${ca}/${n * 2}` };
}
for (const hp of [2500, 2200]) {
  (STRUCTURE_HP as { outpost: number }).outpost = hp;
  console.log(`outpostHp=${hp}`, JSON.stringify(rates(["M00","M01", "M01b"])), JSON.stringify(lab(20)));
}
