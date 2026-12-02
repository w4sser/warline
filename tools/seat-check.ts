/** Seat-bias check: same deck on both sides, bot seeds swapped every other match. */
import { STARTER_DECKS, type Slot } from "@warline/content";
import { createMatch, privateView, publicView, setReady, step, submitCommand } from "@warline/simulation";
import { BotCommander } from "../apps/server/src/bot.ts";
const N = Number(process.argv[2] ?? 30);
for (const deckName of ["combinedArms", "counterTempo"] as const) {
  const wins = { s0: 0, s1: 0, draw: 0 };
  for (let i = 0; i < N; i++) {
    const seed = 3000 + (i >> 1);
    const deck = [...STARTER_DECKS[deckName]];
    const m = createMatch({ matchId: "s" + i, seed, decks: [deck, [...deck]] });
    const [a, b] = i % 2 ? [seed + 7, seed] : [seed, seed + 7];
    const bots = [new BotCommander(0, a, 24), new BotCommander(1, b, 24)];
    setReady(m, 0);
    setReady(m, 1);
    while (m.phase !== "ended") {
      for (const bt of bots) {
        const c = bt.decide(publicView(m), privateView(m, bt.slot));
        if (c) submitCommand(m, bt.slot as Slot, { type: "deploy", ...c });
      }
      step(m);
    }
    const w = m.result?.winner;
    if (w === 0) wins.s0++;
    else if (w === 1) wins.s1++;
    else wins.draw++;
  }
  console.log(deckName, JSON.stringify(wins));
}
