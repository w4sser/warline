/**
 * TECH-3 real-lane scenario runner. Structures fire, placements are checked for legality, and
 * every scenario is run across a grid of response timings and placements.
 *
 *   npx tsx tools/scenarios.ts            -> console summary + docs/balance/scenarios-<balance>.md/json
 *
 * Results are evidence for docs/BALANCE.md. They are NOT claims about fun or final balance.
 */
import { writeFileSync } from "node:fs";
import { BALANCE_VERSION, CARD_BALANCE, STARTER_DECKS, checkPlacement, type Slot } from "@warline/content";
import { SIMULATION_VERSION, createMatch, setReady, spawnForScenario, step, type Entity, type Match } from "@warline/simulation";

interface Spawn {
  slot: Slot;
  cardId: string;
  x: number;
  z: number;
  /** Deploy when the attacker's lead unit has reached this own-relative depth (slot 0 frame: z), or at tick 0. */
  whenLeadZ?: number;
  delayTicks?: number;
}

interface RunResult {
  scenario: string;
  variant: string;
  seed: number;
  legal: boolean;
  ticks: number;
  spent: [number, number];
  survivors: [string[], string[]];
  attackerAlive: boolean;
  responderAlive: boolean;
  outpostDamage: number;
  outpostFell: boolean;
  /** Supply-weighted value destroyed: cost × fraction of hp lost (dead = full cost). */
  valueLost: [number, number];
  hqDamage: number;
  /** Ticks from scenario start until the contested Outpost first took damage (-1 = never). */
  firstOutpostHitTick: number;
  /**
   * Defender's net trade in Supply-equivalents: attacker value lost − defender value lost −
   * objective value (Outpost ≈ 8 Supply per 2500 hp, HQ ≈ 12 per 4000 hp). > 0 favours the defender.
   */
  net: number;
  favorable: boolean;
}

interface Scenario {
  id: string;
  title: string;
  /** Whose favourable outcome is measured. */
  measures: string;
  target?: string;
  variants: { label: string; spawns: Spawn[] }[];
  maxTicks: number;
  favorable: (r: Omit<RunResult, "favorable">, m: Match) => boolean;
}

const OUTPOST = "s1-op0"; // defender (slot 1) outpost in lane 0, the contested lane

function runOne(s: Scenario, v: { label: string; spawns: Spawn[] }, seed: number): RunResult {
  const m = createMatch({ matchId: `${s.id}-${seed}`, seed, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  const pending = v.spawns.map((sp) => ({ ...sp, done: false, due: -1 }));
  const spawned: Entity[] = [];
  const spent: [number, number] = [0, 0];
  let legal = true;
  const op = m.structures.find((x) => x.id === OUTPOST)!;
  const opHp0 = op.hp;
  const hq = m.structures.find((x) => x.id === "s1-hq")!;
  const hqHp0 = hq.hp;
  let lead: Entity | null = null;
  let firstHit = -1;
  let t = 0;
  for (; t < s.maxTicks && m.phase !== "ended"; t++) {
    for (const p of pending) {
      if (p.done) continue;
      const leadZ = lead ? lead.z : -99;
      if (p.due < 0 && (p.whenLeadZ === undefined || leadZ >= p.whenLeadZ)) p.due = t + (p.delayTicks ?? 0);
      if (p.due >= 0 && t >= p.due) {
        if (!checkPlacement(p.slot, p.cardId, p.x, p.z).ok) legal = false;
        const e = spawnForScenario(m, p.slot, p.cardId, p.x, p.z);
        spawned.push(e);
        spent[p.slot] += CARD_BALANCE[p.cardId]!.supply;
        if (p.slot === 0 && !lead) lead = e;
        p.done = true;
      }
    }
    step(m);
    if (firstHit < 0 && op.hp < opHp0) firstHit = t;
    const alive = (slot: Slot) => spawned.some((e) => e.owner === slot && m.entities.has(e.id) && e.kind !== "mine" && e.kind !== "effect");
    // Stop once the attacking side is gone (plus a short tail), otherwise run to maxTicks.
    if (pending.every((p) => p.done) && !alive(0) && t > 40) {
      // Let the survivors act for a few more seconds (objective damage), then stop.
      for (let k = 0; k < 20 * 8 && m.phase !== "ended"; k++) step(m);
      break;
    }
  }
  const surv = (slot: Slot) => spawned.filter((e) => e.owner === slot && m.entities.has(e.id) && e.kind !== "mine" && e.kind !== "effect").map((e) => `${e.cardId}:${Math.round(e.hp)}`);
  const base = {
    scenario: s.id,
    variant: v.label,
    seed,
    legal,
    ticks: m.tick,
    spent,
    survivors: [surv(0), surv(1)] as [string[], string[]],
    attackerAlive: surv(0).length > 0,
    responderAlive: surv(1).length > 0,
    outpostDamage: Math.round(opHp0 - op.hp),
    outpostFell: op.hp <= 0,
    valueLost: ([0, 1] as Slot[]).map((slot) =>
      Math.round(
        spawned
          .filter((e) => e.owner === slot && e.kind !== "effect")
          .reduce((a, e) => a + CARD_BALANCE[e.cardId]!.supply * (m.entities.has(e.id) ? (e.kind === "mine" ? 0 : 1 - Math.max(0, e.hp) / e.maxHp) : 1), 0) * 10,
      ) / 10,
    ) as [number, number],
    hqDamage: Math.round(hqHp0 - hq.hp),
    firstOutpostHitTick: firstHit,
    net: 0,
  };
  base.net = Math.round((base.valueLost[0] - base.valueLost[1] - (8 * base.outpostDamage) / 2500 - (12 * base.hqDamage) / 4000) * 10) / 10;
  return { ...base, favorable: s.favorable(base, m) };
}

const xs = [-6.3, -5.5, -4.6];
const grid = <T,>(a: T[], b: T[]) => a.flatMap((x) => b.map((y) => [x, y] as const));

/** Defender responses: lateral × depth × trigger timing (lead unit progress). */
/**
 * Plausible response timings: early (immediately, unit walks out without structure support),
 * on time (lead unit near/over the bridge), and late (lead unit already at the Outpost for ~5 s).
 */
const TIMINGS: { label: string; whenLeadZ: number; delayTicks?: number }[] = [
  { label: "early", whenLeadZ: -99 },
  { label: "bridge", whenLeadZ: -1 },
  { label: "crossed", whenLeadZ: 2.5 },
  { label: "late", whenLeadZ: 6.5, delayTicks: 100 },
];
function responses(card: string, depths = [4, 6, 8], timings = TIMINGS) {
  const out: { label: string; resp: Spawn }[] = [];
  for (const [x, depth] of grid(xs, depths))
    for (const tm of timings) out.push({ label: `${card}@(${x},${depth}) ${tm.label}`, resp: { slot: 1, cardId: card, x, z: depth, whenLeadZ: tm.whenLeadZ, ...(tm.delayTicks ? { delayTicks: tm.delayTicks } : {}) } });
  return out;
}

/** Unanswered baseline: what the attacking card achieves with no response (structures only). */
const baselineNet = new Map<string, number>();
function baseline(card: string): number {
  if (!baselineNet.has(card)) {
    const r = runOne({ id: `M00-${card}`, title: "", measures: "", maxTicks: 20 * 45, variants: [], favorable: () => false }, { label: "unanswered", spawns: [{ slot: 0, cardId: card, x: -5.5, z: -4 }] }, 99);
    baselineNet.set(card, r.net);
  }
  return baselineNet.get(card)!;
}

const scenarios: Scenario[] = [
  {
    id: "M00",
    title: "Baseline: unanswered Strv 121 vs structures only (pacing reference, not a counter test)",
    measures: "attacker",
    target: "an unanswered armored push should cost the defender real Outpost hp",
    maxTicks: 20 * 45,
    variants: [{ label: "unanswered strv121", spawns: [{ slot: 0, cardId: "strv121", x: -5.5, z: -4 }] }, { label: "unanswered jeep", spawns: [{ slot: 0, cardId: "jeep", x: -5.5, z: -4 }] }, { label: "unanswered rifle", spawns: [{ slot: 0, cardId: "rifle", x: -5.5, z: -4 }] }],
    favorable: (r) => r.outpostDamage >= 500,
  },
  {
    id: "M01",
    title: "Core armor trade: Anti-armor Section (3) answers an unsupported Strv 121 (5) in a real lane",
    measures: "defender",
    target: "70–85% favourable",
    maxTicks: 20 * 45,
    variants: responses("antiarmor").map((r) => ({ label: r.label, spawns: [{ slot: 0, cardId: "strv121", x: -5.5, z: -4 }, r.resp] })),
    // Favourable trade for the defender: more Supply value destroyed than lost, and the threat neutralized.
    favorable: (r) => r.net > 0,
  },
  {
    id: "M01b",
    title: "Protected armor: Strv 121 + Rifle screen vs the same AT response",
    measures: "defender",
    target: "clearly lower than M01 (protection matters)",
    maxTicks: 20 * 45,
    variants: responses("antiarmor").map((r) => ({ label: r.label, spawns: [{ slot: 0, cardId: "strv121", x: -5.5, z: -4 }, { slot: 0, cardId: "rifle", x: -5.5, z: -2.6 }, r.resp] })),
    favorable: (r) => r.net > 0,
  },
  ...(["jeep", "rifle", "strf9040"] as const).map(
    (card): Scenario => ({
      id: `M02-${card}`,
      title: `Reverse answer: exposed Anti-armor Section pushing a lane, answered by ${card} (${CARD_BALANCE[card]!.supply})`,
      measures: "defender (responder)",
      target: "majority favourable",
      maxTicks: 20 * 45,
      variants: responses(card).map((r) => ({ label: r.label, spawns: [{ slot: 0, cardId: "antiarmor", x: -5.5, z: -4 }, r.resp] })),
      favorable: (r) => r.net > 0,
    }),
  ),
  {
    id: "M05",
    title: "Cooperation: Strv 121 + Strf 9040 + Rifle push vs AT + Rifle response",
    measures: "attacker",
    target: "stronger than lone armor (more outpost damage), but answerable",
    maxTicks: 20 * 50,
    variants: responses("antiarmor", [5, 7], TIMINGS.slice(1, 3)).map((r) => ({
      label: r.label,
      spawns: [
        { slot: 0, cardId: "strv121", x: -5.5, z: -4 },
        { slot: 0, cardId: "strf9040", x: -5.0, z: -6 },
        { slot: 0, cardId: "rifle", x: -6.0, z: -3 },
        r.resp,
        { ...r.resp, cardId: "rifle", x: r.resp.x + 0.6, z: r.resp.z - 1.2 },
      ],
    })),
    favorable: (r) => r.net < 0,
  },
  ...(["rifle", "jeep"] as const).map(
    (card): Scenario => ({
      id: `M06-bunker-vs-${card}`,
      title: `Defensive utility: Bunker (3) placed ahead of a ${card} rush (x2)`,
      measures: "defender",
      target: "bunker gives bounded value vs cheap pressure",
      maxTicks: 20 * 45,
      variants: grid(xs, [4, 6]).flatMap(([x, d]) =>
        [-6, -3].map((delay) => ({
          label: `bunker@(${x},${d}) rush from z=${delay}`,
          spawns: [
            { slot: 1, cardId: "bunker", x, z: d },
            { slot: 0, cardId: card, x: -5.5, z: delay },
            { slot: 0, cardId: card, x: -4.8, z: delay - 1 },
          ],
        })),
      ),
      favorable: (r) => r.net > 0,
    }),
  ),
  {
    id: "M06-bunker-vs-tank",
    title: "Defensive utility: Bunker (3) vs Strv 121 (armor should beat a static bunker)",
    measures: "attacker",
    target: "armor wins (bunker is not an armor answer)",
    maxTicks: 20 * 45,
    variants: grid(xs, [4, 6]).map(([x, d]) => ({ label: `bunker@(${x},${d})`, spawns: [{ slot: 1, cardId: "bunker", x, z: d }, { slot: 0, cardId: "strv121", x: -5.5, z: -4 }] })),
    favorable: (r) => r.net < 0,
  },
  ...(["jeep", "strv121"] as const).map(
    (card): Scenario => ({
      id: `M06-mines-vs-${card}`,
      title: `Defensive utility: Vehicle Mines (2) on the lane vs ${card}`,
      measures: "defender",
      target: card === "jeep" ? "informational: Outposts already punish lone cheap vehicles (brief targets expensive vehicles)" : "mines (incl. their 2 Supply) leave the defender better off than not answering",
      maxTicks: 20 * 45,
      variants: grid(xs, [3.5, 5, 7]).map(([x, d]) => ({ label: `mines@(${x},${d})`, spawns: [{ slot: 1, cardId: "mines", x, z: d }, { slot: 0, cardId: card, x: -5.5, z: -4 }] })),
      favorable: (r) => r.net > baseline(card),
    }),
  ),
  {
    id: "M07",
    title: "Boost timing: Covering Fire cast on a Strv 121 + Rifle push as it reaches the bridge",
    measures: "attacker",
    target: "boosted push reaches the Outpost measurably sooner; no value on an empty lane",
    maxTicks: 20 * 40,
    variants: [0, 1].flatMap((withBoost) =>
      [-4, -6].map((z) => ({
        label: `${withBoost ? "with" : "without"} boost, push from z=${z}`,
        spawns: [
          { slot: 0, cardId: "strv121", x: -5.5, z },
          { slot: 0, cardId: "rifle", x: -5.5, z: z + 1.4 },
          ...(withBoost ? [{ slot: 0 as Slot, cardId: "coverfire", x: -5.5, z: -2.0, whenLeadZ: -3.2 }] : []),
        ],
      })),
    ),
    favorable: (r) => r.firstOutpostHitTick >= 0,
  },
  {
    id: "M05b",
    title: "Cooperation answered at comparable Supply: same push vs AT + Strf 9040 + Rifle (9)",
    measures: "defender",
    target: "a correct combined answer at similar cost can hold",
    maxTicks: 20 * 50,
    variants: responses("antiarmor", [5, 7], TIMINGS.slice(1, 3)).map((r) => ({
      label: r.label,
      spawns: [
        { slot: 0, cardId: "strv121", x: -5.5, z: -4 },
        { slot: 0, cardId: "strf9040", x: -5.0, z: -6 },
        { slot: 0, cardId: "rifle", x: -6.0, z: -3 },
        r.resp,
        { ...r.resp, cardId: "rifle", x: r.resp.x + 0.6, z: r.resp.z - 1.2 },
        { ...r.resp, cardId: "strf9040", x: r.resp.x - 0.4, z: r.resp.z + 1.2 },
      ],
    })),
    favorable: (r) => r.net > 0,
  },
];

export function rates(ids?: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of scenarios) {
    if (ids && !ids.includes(s.id)) continue;
    const rs = s.variants.map((v, i) => runOne(s, v, 100 + i));
    out[s.id] = Math.round((rs.filter((r) => r.favorable).length / rs.length) * 100);
  }
  return out;
}

const isMain = process.argv[1]?.endsWith("scenarios.ts");
const all: RunResult[] = [];
const lines: string[] = [];
if (isMain) {
lines.push(`# Scenario report — ${BALANCE_VERSION} / ${SIMULATION_VERSION}`, "", `Generated by \`npx tsx tools/scenarios.ts\`. Real lanes, structures firing, legal placements checked. Seeds do not affect combat (deterministic); they only vary deck order.`, "");
lines.push("| Scenario | Measures | Target | Runs | Favourable | Rate | Illegal placements |", "| --- | --- | --- | ---: | ---: | ---: | ---: |");
const detail: string[] = [];
for (const s of scenarios) {
  const rs = s.variants.map((v, i) => runOne(s, v, 100 + i));
  all.push(...rs);
  const fav = rs.filter((r) => r.favorable).length;
  const illegal = rs.filter((r) => !r.legal).length;
  const rate = Math.round((fav / rs.length) * 100);
  lines.push(`| ${s.id} | ${s.measures} | ${s.target ?? ""} | ${rs.length} | ${fav} | ${rate}% | ${illegal} |`);
  console.log(`${s.id.padEnd(22)} ${String(fav).padStart(3)}/${rs.length} (${rate}%)  ${s.title}`);
  if (s.id === "M07") {
    for (const r of rs) console.log(`   ${r.variant.padEnd(32)} firstOutpostHit=${(r.firstOutpostHitTick / 20).toFixed(1)}s outpostDamage=${r.outpostDamage} net=${r.net}`);
  }
  detail.push(`### ${s.id} — ${s.title}`, "", "| Variant | Spent A/D | Value lost A/D | Survivors A | Survivors D | Outpost dmg | HQ dmg | Net (def) | Favourable |", "| --- | --- | --- | --- | --- | ---: | ---: | ---: | --- |");
  for (const r of rs) detail.push(`| ${r.variant} | ${r.spent.join("/")} | ${r.valueLost.join("/")} | ${r.survivors[0].join(" ") || "—"} | ${r.survivors[1].join(" ") || "—"} | ${r.outpostDamage} | ${r.hqDamage} | ${r.net} | ${r.favorable ? "yes" : "no"} |`);
  detail.push("");
}
lines.push("", "## Details", "", ...detail);
writeFileSync(`docs/balance/scenarios-${BALANCE_VERSION}.md`, lines.join("\n"));
writeFileSync(`docs/balance/scenarios-${BALANCE_VERSION}.json`, JSON.stringify({ balance: BALANCE_VERSION, simulation: SIMULATION_VERSION, results: all }, null, 1));
}
