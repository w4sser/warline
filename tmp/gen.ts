import { STARTER_DECKS } from "@warline/content";
import { createMatch, privateView, publicView, setReady, step, submitCommand } from "@warline/simulation";
import { BotCommander } from "../apps/server/src/bot.ts";
import { recordMatch } from "../apps/server/src/stats.ts";
const out = [];
const decks = Object.values(STARTER_DECKS);
for (let i = 0; i < 6; i++) {
  const m = createMatch({ matchId: "g" + i, seed: 100 + i, decks: [[...decks[i % decks.length]!], [...decks[(i + 1) % decks.length]!]] });
  setReady(m, 0); setReady(m, 1);
  const bots = [new BotCommander(0, 3, 10), new BotCommander(1, 4, 10)];
  let n = 0;
  while (!m.result && m.tick < 20 * 400) {
    for (const b of bots) { const c = b.decide(publicView(m), privateView(m, b.slot)); if (c) submitCommand(m, b.slot, { type: "deploy", ...c, commandId: `c${n++}` } as never); }
    step(m);
  }
  const s = recordMatch(m, i % 3 ? "bot" : "pvp", "normal")!;
  s.at = new Date(Date.now() - i * 86400e3 * 0.7).toISOString();
  if (i > 3) s.content = "old-version";
  out.push(s);
}
console.error(JSON.stringify(out).length);
process.stdout.write(JSON.stringify(out));
