/** Parameter sweep helper: edit CONFIGS. Prints scenario rates (methodology v2). */
import { STRUCTURE_WEAPONS } from "@warline/content";
import { rates } from "./scenarios.ts";
const base = JSON.parse(JSON.stringify(STRUCTURE_WEAPONS));
const CONFIGS: [string, number][] = [["outpost dmg ×1.0", 1], ["outpost dmg ×0.75", 0.75], ["outpost dmg ×0.6", 0.6]];
for (const [name, k] of CONFIGS) {
  for (const kind of ["hq", "outpost"] as const) {
    STRUCTURE_WEAPONS[kind] = JSON.parse(JSON.stringify(base[kind]));
    if (kind === "outpost") for (const c of Object.keys(STRUCTURE_WEAPONS.outpost.damage) as (keyof typeof STRUCTURE_WEAPONS.outpost.damage)[]) STRUCTURE_WEAPONS.outpost.damage[c] = Math.round(base.outpost.damage[c] * k);
  }
  console.log(name.padEnd(20), JSON.stringify(rates()));
}
