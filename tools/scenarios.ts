/**
 * TECH-3 real-lane scenario runner (methodology v2, after critic round 3).
 *
 *   npx tsx tools/scenarios.ts   -> console summary + docs/balance/scenarios-<balance>.md/.json
 *
 * Method
 * - Real lanes, structures fire. The attacker's spawns are fixed; each variant adds one response
 *   (card × lateral × depth × delay in seconds after the attack starts).
 * - Illegal placements are NEVER simulated: they are counted as "excluded (illegal)".
 * - Responses that would come after the attacker is already gone/the run ended are "n/a".
 * - Outcome = defender's net trade in Supply-equivalents over a fixed window:
 *   attacker value destroyed − defender value lost (incl. consumed mines) − objective value
 *   (Outpost ≈ 8 Supply per 2500 hp, HQ ≈ 12 per 4000 hp).
 * - Damage the responder's units deal to the attacker's own structures counts for the defender
 *   (counter-pressure/tempo), with the same objective values.
 * - A response is FAVOURABLE only if it is a positive trade (net > 0) AND beats the UNANSWERED
 *   BASELINE (same attack, no response): structures alone already punish many attacks.
 * - Reported per scenario: favourable/valid, the latest delay that is still favourable (response
 *   window), and how many distinct outcomes the variants actually produced.
 * The simulation is deterministic: a variant is one exact outcome, not a random sample.
 */
import { writeFileSync } from "node:fs";
import { BALANCE_VERSION, CARD_BALANCE, STARTER_DECKS, checkPlacement, type Slot } from "@warline/content";
import { SIMULATION_VERSION, createMatch, setReady, spawnForScenario, step, type Entity, type Match } from "@warline/simulation";

interface Spawn {
  slot: Slot;
  cardId: string;
  x: number;
  z: number;
  /** Seconds after the attack starts. */
  delay?: number;
  /** Holds position (e.g. a group sieging/defending a point) — used for strike scenarios. */
  hold?: boolean;
}

interface Outcome {
  ticks: number;
  spent: [number, number];
  valueLost: [number, number];
  outpostDamage: number;
  hqDamage: number;
  /** Damage the responder's units dealt to the ATTACKER's structures (counter-pressure / tempo). */
  counterDamage: number;
  net: number;
  survivors: [string[], string[]];
  responded: boolean;
}

const OUTPOST = "s1-op0";
const WINDOW_TICKS = 20 * 60;

function simulate(spawns: Spawn[], seed: number): Outcome {
  const m: Match = createMatch({ matchId: `sc-${seed}`, seed, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  const op = m.structures.find((x) => x.id === OUTPOST)!;
  const hq = m.structures.find((x) => x.id === "s1-hq")!;
  const [op0, hq0] = [op.hp, hq.hp];
  const own0 = m.structures.filter((x) => x.owner === 0).map((x) => x.hp);
  const spawned: Entity[] = [];
  const spent: [number, number] = [0, 0];
  const pending = spawns.map((s) => ({ ...s, done: false }));
  let responded = !spawns.some((s) => s.slot === 1);
  for (let t = 0; t < WINDOW_TICKS && m.phase !== "ended"; t++) {
    for (const p of pending) {
      if (p.done || t < Math.round((p.delay ?? 0) * 20)) continue;
      const ent = spawnForScenario(m, p.slot, p.cardId, p.x, p.z);
      if (p.hold) ent.speed = 0;
      spawned.push(ent);
      spent[p.slot] += CARD_BALANCE[p.cardId]!.supply;
      if (p.slot === 1) responded = true;
      p.done = true;
    }
    step(m);
  }
  const alive = (e: Entity) => m.entities.has(e.id);
  const valueLost = ([0, 1] as Slot[]).map(
    (slot) =>
      Math.round(
        spawned
          .filter((e) => e.owner === slot && e.kind !== "effect")
          .reduce((a, e) => a + CARD_BALANCE[e.cardId]!.supply * (alive(e) ? (e.kind === "mine" ? 0 : 1 - Math.max(0, e.hp) / e.maxHp) : 1), 0) * 10,
      ) / 10,
  ) as [number, number];
  const outpostDamage = Math.round(op0 - op.hp);
  const hqDamage = Math.round(hq0 - hq.hp);
  const counter = m.structures.filter((x) => x.owner === 0).map((x, i) => ({ kind: x.kind, dmg: own0[i]! - x.hp }));
  const counterValue = counter.reduce((a, c) => a + (c.kind === "hq" ? (12 * c.dmg) / 4000 : (8 * c.dmg) / 2500), 0);
  const counterDamage = Math.round(counter.reduce((a, c) => a + c.dmg, 0));
  const net = Math.round((valueLost[0] - valueLost[1] - (8 * outpostDamage) / 2500 - (12 * hqDamage) / 4000 + counterValue) * 10) / 10;
  const surv = (slot: Slot) => spawned.filter((e) => e.owner === slot && alive(e) && e.kind !== "effect" && e.kind !== "mine").map((e) => `${e.cardId}:${Math.round(e.hp)}`);
  return { ticks: m.tick, spent, valueLost, outpostDamage, hqDamage, counterDamage, net, survivors: [surv(0), surv(1)], responded };
}

interface Scenario {
  id: string;
  title: string;
  target: string;
  attack: Spawn[];
  /** Response card(s) placed together at each grid point. */
  response: { cardId: string; dx?: number; dz?: number }[];
  depths?: number[];
  xs?: number[];
  delays?: number[];
  /** Which metric the target refers to. "trade": net > 0; "baseline": net > unanswered; "both". */
  metric?: "trade" | "baseline" | "both";
  /** Whose favourable outcome is measured (default defender). For "attacker", net signs flip. */
  side?: "defender" | "attacker";
  /**
   * Follow-up spawns by the ATTACKER after the response (M02 "reverse answer"): the grid then
   * varies the follow-up instead of the response, and the baseline is the attack + fixed response.
   */
  fixedResponse?: Spawn[];
}

const DELAYS = [0, 5, 10, 15, 20, 25, 30];
const XS = [-6.3, -5.5, -4.6];
const DEPTHS = [4, 5.5, 7];

interface Row {
  scenario: string;
  variant: string;
  delay: number;
  status: "ok" | "illegal";
  outcome?: Outcome;
  favorable?: boolean;
  positiveTrade?: boolean;
  beatsBaseline?: boolean;
}

function runScenario(s: Scenario): { rows: Row[]; base: Outcome } {
  const fixed = s.fixedResponse ?? [];
  const base = simulate([...s.attack, ...fixed], 7);
  const rows: Row[] = [];
  const respSlot: Slot = s.fixedResponse ? 0 : 1; // follow-ups are attacker cards on the attacker's half
  const sign = s.side === "attacker" ? -1 : 1;
  for (const delay of s.delays ?? DELAYS)
    for (const x of s.xs ?? XS)
      for (const depth of s.depths ?? DEPTHS) {
        const z = respSlot === 1 ? depth : -depth;
        const resp: Spawn[] = s.response.map((r) => ({ slot: respSlot, cardId: r.cardId, x: x + (r.dx ?? 0), z: z + (r.dz ?? 0), delay }));
        const label = `${s.response.map((r) => r.cardId).join("+")}@(${x},${z}) +${delay}s`;
        if (resp.some((r) => !checkPlacement(r.slot, r.cardId, r.x, r.z).ok)) {
          rows.push({ scenario: s.id, variant: label, delay, status: "illegal" });
          continue;
        }
        const o = simulate([...s.attack, ...fixed, ...resp], 7);
        const v = sign * o.net;
        const b = sign * base.net;
        const positiveTrade = s.fixedResponse ? v > b : v > 0;
        const beatsBaseline = v > b;
        const metric = s.metric ?? "both";
        const favorable = metric === "trade" ? positiveTrade : metric === "baseline" ? beatsBaseline : positiveTrade && beatsBaseline;
        rows.push({ scenario: s.id, variant: label, delay, status: "ok", outcome: o, favorable, positiveTrade, beatsBaseline });
      }
  return { rows, base };
}

const tank: Spawn = { slot: 0, cardId: "strv121", x: -5.5, z: -4 };
const scenarios: Scenario[] = [
  { id: "M01", title: "Core armor trade: Anti-armor Section (3) answers an unsupported Strv 121 (5)", target: "70–85 % positive trades over the response window (metric: trade)", metric: "trade", attack: [tank], response: [{ cardId: "antiarmor" }] },
  { id: "M01b", title: "Protected armor: Strv 121 + Rifle screen vs the same lone AT", target: "clearly lower than M01 (metric: trade)", metric: "trade", attack: [tank, { slot: 0, cardId: "rifle", x: -5.5, z: -2.6 }], response: [{ cardId: "antiarmor" }] },
  ...(["jeep", "rifle", "strf9040"] as const).map(
    (c): Scenario => ({
      id: `M02-${c}`,
      title: `Reverse answer: after AT answers a Strv 121, the attacker punishes the exposed AT with ${c} (${CARD_BALANCE[c]!.supply})`,
      target: "follow-up improves the attacker's outcome in most timings (attacker view vs no follow-up)",
      side: "attacker",
      metric: "baseline",
      attack: [tank],
      fixedResponse: [{ slot: 1, cardId: "antiarmor", x: -5.5, z: 5.5, delay: 5 }],
      response: [{ cardId: c }],
      depths: [2.5, 4, 6],
      delays: [5, 8, 11, 14],
    }),
  ),
  {
    id: "M05",
    title: "Cooperation: Strv 121 + Strf 9040 + Rifle (11) vs AT + Rifle (5)",
    target: "combined push is hard to stop with a cheap partial answer (metric: trade, low expected)",
    metric: "trade",
    attack: [tank, { slot: 0, cardId: "strf9040", x: -5.0, z: -6 }, { slot: 0, cardId: "rifle", x: -6.0, z: -3 }],
    response: [{ cardId: "antiarmor" }, { cardId: "rifle", dx: 0.6, dz: -1.2 }],
    delays: [0, 5, 10, 15],
  },
  {
    id: "M05b",
    title: "Cooperation vs comparable answer: same push vs AT + Strf 9040 + Rifle (9)",
    target: "a correct combined answer at similar cost should often hold (metric: trade)",
    metric: "trade",
    attack: [tank, { slot: 0, cardId: "strf9040", x: -5.0, z: -6 }, { slot: 0, cardId: "rifle", x: -6.0, z: -3 }],
    response: [{ cardId: "antiarmor" }, { cardId: "rifle", dx: 0.6, dz: -1.2 }, { cardId: "strf9040", dx: -0.4, dz: 1.2 }],
    delays: [0, 5, 10, 15],
  },
  ...(["rifle", "jeep"] as const).map((c): Scenario => ({
    id: `M06-bunker-vs-2x${c}`,
    title: `Bunker (3) vs a 2×${c} rush`,
    target: "bunker beats not answering (metric: baseline)",
    metric: "baseline",
    attack: [{ slot: 0, cardId: c, x: -5.5, z: -4 }, { slot: 0, cardId: c, x: -4.8, z: -5 }],
    response: [{ cardId: "bunker" }],
    delays: [0, 5],
  })),
  { id: "M06-bunker-vs-tank", title: "Bunker (3) vs Strv 121 — armor is meant to beat a bunker", target: "informational (expected NOT favourable)", metric: "baseline", attack: [tank], response: [{ cardId: "bunker" }], delays: [0, 5] },
  ...(["jeep", "strv121"] as const).map((c): Scenario => ({ id: `M06-mines-vs-${c}`, title: `Vehicle Mines (2) vs ${c}`, target: c === "jeep" ? "informational (brief targets expensive vehicles)" : "mines beat not answering (metric: baseline)", metric: "baseline", attack: [{ slot: 0, cardId: c, x: -5.5, z: -4 }], response: [{ cardId: "mines" }], depths: [3, 4, 5.5], delays: [0, 3] })),
  ...(["draken", "gepard"] as const).map((c): Scenario => ({
    id: `M03-${c}-vs-hind`,
    title: `Air counter: ${c} (${CARD_BALANCE[c]!.supply}) answers a Hind (5) pushing the lane`,
    target: c === "draken" ? "jet hard-counters an exposed helicopter (metric: both)" : "dedicated AA answers persistent air (metric: both)",
    attack: [{ slot: 0, cardId: "hind", x: -5.5, z: -4 }],
    response: [{ cardId: c }],
    depths: [3, 5, 7],
    delays: [0, 3, 6, 9],
  })),
  {
    id: "M04-viggen-vs-cluster",
    title: "Strike: Viggen (4) on a holding Strv 121 + Rifle + AT group on its own half (e.g. defending an outpost)",
    target: "strike beats not answering (metric: baseline); informational for timing",
    metric: "baseline",
    attack: [{ slot: 0, cardId: "strv121", x: -5.5, z: -6, hold: true }, { slot: 0, cardId: "rifle", x: -4.6, z: -5.4, hold: true }, { slot: 0, cardId: "antiarmor", x: -6.3, z: -5.6, hold: true }],
    response: [{ cardId: "viggen" }],
    xs: [-6.0, -5.5, -5.0],
    depths: [-6.5, -5.8, -5.0],
    delays: [0, 5],
  },
  {
    id: "M07",
    title: "Covering Fire (2) cast on a Strv 121 + Rifle push at the bridge (no defender response)",
    target: "boosted push is worth its 2 Supply vs the same push unboosted",
    attack: [tank, { slot: 0, cardId: "rifle", x: -5.5, z: -2.6 }],
    response: [],
  },
];

function summarize(s: Scenario, rows: Row[], base: Outcome) {
  const ok = rows.filter((r) => r.status === "ok");
  const fav = ok.filter((r) => r.favorable);
  const delays = [...new Set(ok.map((r) => r.delay))].sort((a, b) => a - b);
  const byDelay = delays.map((d) => `${d}s ${ok.filter((r) => r.delay === d && r.favorable).length}/${ok.filter((r) => r.delay === d).length}`).join(", ");
  const latest = fav.length ? Math.max(...fav.map((r) => r.delay)) : null;
  const distinct = new Set(ok.map((r) => JSON.stringify([r.outcome!.net, r.outcome!.survivors]))).size;
  const pct = (n: number) => (ok.length ? Math.round((n / ok.length) * 100) : 0);
  return {
    ok: ok.length,
    illegal: rows.length - ok.length,
    fav: fav.length,
    rate: pct(fav.length),
    tradeRate: pct(ok.filter((r) => r.positiveTrade).length),
    baselineRate: pct(ok.filter((r) => r.beatsBaseline).length),
    byDelay,
    latest,
    distinct,
    baseNet: base.net,
  };
}

/**
 * M07 Covering Fire (owner decision 2026-12-02: protects units; own half = shield, enemy half =
 * suppression). Compares the same engagement with and without the card. Gain is in
 * Supply-equivalents for the side that casts it; the card costs 2.
 */
function m07() {
  const rows: string[] = [];
  const at = (delay: number): Spawn => ({ slot: 1, cardId: "antiarmor", x: -5.5, z: 5.5, delay });
  for (const delay of [3, 6, 9]) {
    // Offensive: attacker pushes Strv 121 + Rifle, suppresses the AT that answers.
    const push: Spawn[] = [tank, { slot: 0, cardId: "rifle", x: -5.5, z: -2.6 }, at(delay)];
    const off0 = simulate(push, 7);
    const off1 = simulate([...push, { slot: 0, cardId: "coverfire", x: -5.5, z: 5.0, delay: delay + 2 }], 7);
    rows.push(`| offensive (suppress the AT), AT at +${delay}s | ${-off0.net} | ${-off1.net} | ${Math.round((off0.net - off1.net) * 10) / 10} |`);
  }
  for (const delay of [3, 6, 9]) {
    // Defensive: defender answers with AT + Rifle and shields them where the fight happens.
    const base: Spawn[] = [tank, { slot: 0, cardId: "strf9040", x: -5.0, z: -6 }, at(delay), { slot: 1, cardId: "rifle", x: -4.9, z: 4.3, delay }];
    const def0 = simulate(base, 7);
    const def1 = simulate([...base, { slot: 1, cardId: "coverfire", x: -5.3, z: 4.6, delay: delay + 2 }], 7);
    rows.push(`| defensive (shield AT + Rifle) vs Strv 121 + Strf 9040, answer at +${delay}s | ${def0.net} | ${def1.net} | ${Math.round((def1.net - def0.net) * 10) / 10} |`);
  }
  return rows;
}

export function rates(ids?: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of scenarios) {
    if (ids && !ids.includes(s.id)) continue;
    if (!s.response.length) continue;
    const { rows, base } = runScenario(s);
    out[s.id] = summarize(s, rows, base).rate;
  }
  return out;
}

if (process.argv[1]?.endsWith("scenarios.ts")) {
  const md: string[] = [
    `# Scenario report — ${BALANCE_VERSION} / ${SIMULATION_VERSION} (methodology v2)`,
    "",
    "Generated by `npx tsx tools/scenarios.ts`. See the header of that file for the method. Favourable = the response leaves the defender better off than **not answering** (unanswered baseline). Illegal placements are excluded, not simulated. Delays are seconds after the attack starts.",
    "",
    "| Scenario | Target (metric) | Valid runs | Excluded (illegal) | Favourable (target metric) | Positive trade | Beats baseline | Favourable by delay | Latest favourable delay | Distinct outcomes | Baseline net |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |",
  ];
  const detail: string[] = [];
  const json: Record<string, unknown> = {};
  for (const s of scenarios) {
    if (!s.response.length) continue;
    const { rows, base } = runScenario(s);
    const sm = summarize(s, rows, base);
    json[s.id] = { summary: sm, base, rows };
    md.push(`| ${s.id} | ${s.target} | ${sm.ok} | ${sm.illegal} | ${sm.fav} (${sm.rate}%) | ${sm.tradeRate}% | ${sm.baselineRate}% | ${sm.byDelay} | ${sm.latest ?? "—"} | ${sm.distinct} | ${sm.baseNet} |`);
    console.log(`${s.id.padEnd(24)} fav ${String(sm.rate).padStart(3)}%  trade ${String(sm.tradeRate).padStart(3)}%  baseline ${String(sm.baselineRate).padStart(3)}%  n=${sm.ok} illegal=${sm.illegal} latest=${sm.latest ?? "-"}s distinct=${sm.distinct} base=${sm.baseNet} [${sm.byDelay}]`);
    detail.push(`### ${s.id} — ${s.title}`, "", `Unanswered baseline: net ${base.net}, outpost dmg ${base.outpostDamage}, HQ dmg ${base.hqDamage}, attacker survivors ${base.survivors[0].join(" ") || "—"}.`, "", "| Variant | Status | Spent A/D | Value lost A/D | Outpost dmg | HQ dmg | Counter dmg | Net (def) | Favourable |", "| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |");
    for (const r of rows) {
      const o = r.outcome;
      detail.push(o ? `| ${r.variant} | ok | ${o.spent.join("/")} | ${o.valueLost.join("/")} | ${o.outpostDamage} | ${o.hqDamage} | ${o.counterDamage} | ${o.net} | ${r.favorable ? "yes" : "no"} |` : `| ${r.variant} | excluded: illegal placement | | | | | | | |`);
    }
    detail.push("");
  }
  const m7 = m07();
  md.push("", "## M07 Covering Fire (net from the CASTER's view; positive = better for the caster)", "", "| Case | Caster net without | Caster net with | Gain (Supply-eq.; card costs 2) |", "| --- | ---: | ---: | ---: |", ...m7);
  console.log("M07\n" + m7.join("\n"));
  md.push("", "## Details", "", ...detail);
  writeFileSync(`docs/balance/scenarios-${BALANCE_VERSION}.md`, md.join("\n"));
  writeFileSync(`docs/balance/scenarios-${BALANCE_VERSION}.json`, JSON.stringify({ balance: BALANCE_VERSION, simulation: SIMULATION_VERSION, scenarios: json }, null, 1));
}
