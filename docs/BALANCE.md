# BALANCE — version `bal-0.4.0`

All numbers in `packages/content/src/balance.ts` are initial hypotheses. Combat (TECH-2) uses explicit per-weapon damage profiles by target class (infantry / light / armor / air / structure); a missing class is a target-mask exclusion, never a hidden multiplier. Ground-only weapons cannot hit air; sorties are not targetable until TECH-4.

Change log: bal-0.4.0 — Covering Fire redesigned per owner decision (shield own units on own half / suppress enemies on enemy half, −50 %, 4 s, r 2.4). bal-0.3.1 — IFV class reverted to light (critic round 3: armor class broke M02 and overstated the fix); emplacements need 1.8 m extra clearance from structures (no wedged units). Simulation sim-0.3.1: waypoint arrival radius (deadlock fix), slide around emplacements, boostTagged in checksum. bal-0.3.0 — Strf 9040 is an armored target class (AT is its timing-dependent answer; rifles barely scratch it), hp 900→820, dmg vs infantry 70→60 and vs light 70→55; Covering Fire tags units inside its area for its 3 s lifetime (was: only while inside). bal-0.2.1 — bunker range 3.8→4.3; role-based targeting (simulation). bal-0.2.0 — weapons added; Anti-armor vs light lowered 140→110 so cheap light vehicles punish exposed AT (M02 failed with 140: AT out-ranged and killed the jeep first).

## MVP scenario status (TECH-3, bal-0.3.1, scenario methodology v2)
Evidence: `docs/balance/scenarios-bal-0.3.1.md/.json` from `npx tsx tools/scenarios.ts`. Method (see file header): real lanes with structures firing; response delay 0–30 s after the attack in 5 s steps × 3 lateral × 3 depths; **illegal placements excluded** (counted); outcome = defender net trade in Supply-equivalents incl. objective value both ways (Outpost ≈ 8, HQ ≈ 12) over 60 s; two metrics: **positive trade** (net > 0) and **beats not answering** (net > unanswered baseline). Each target names its metric. Deterministic: variants are exact outcomes, rates are shares of the variant grid. Earlier TECH-3 numbers (critic round 3) were artifacts of the timing grid, illegal placements and a missing baseline and are withdrawn.

| Test | Status | Evidence (rate of valid variants) | Reading |
| --- | --- | --- | --- |
| M01 Core armor trade | **conditional** | 54 % positive trades; 86 % beat not answering. By delay: 0–10 s 100 %, 15 s 78 %, ≥ 20 s 0 % | AT answers a lone Strv 121 reliably **if deployed within ~15 s** (before the tank is shelling the Outpost). The 70–85 % target depends on what "plausible timing" means; recorded as a response window instead |
| M01b Protected armor | **pass** | 29 % positive trades for the same lone AT (vs 54 %) | Screening the tank measurably protects it |
| M02 Reverse answer (AT exposed after answering a tank) | **pass** Strf 9040, **conditional** Jeep, **fail** Rifle | Strf 83 % (until ~11 s), Jeep 50 % (only ≤ 8 s), Rifle 0 % | Rifles are too slow to reach an AT standing near the enemy Outpost |
| M03 Air triangle | pass (isolated, TECH-2) | — | Draken part waits for TECH-4 |
| M04 Jet timing | unverified | — | TECH-4 |
| M05 Cooperation (11 vs AT+Rifle 5) | **pass** (as intended) | 0 % positive trades for the cheap answer | Combined push beats a partial cheap answer |
| M05b Cooperation vs comparable answer (9) | **fail / open** | 0 % positive trades, 88 % better than not answering | The answer helps but the Outpost still takes ~2 000 hp; no positive defensive trade exists at ≈ equal Supply → human test; candidates: lower push efficiency vs structures, or stronger defensive utility |
| M06 Bunker vs cheap rush | **fail** (value) | 100 % positive trades but 0 % better than not answering | Outposts already stop 2×Rifle / 2×Jeep; the bunker adds nothing there. Needs a design role (e.g. anchoring a defence vs combined light pushes) |
| M06 Bunker vs armor | as intended | armor wins 100 % | |
| M06 Mines vs Strv 121 | **pass** (baseline) | 78 % better than not answering (trade still negative: the tank reaches the Outpost) | Mines are a partial armor answer |
| M06 Mines vs lone Jeep | informational | 0 % | Outposts handle lone cheap vehicles |
| M07 Covering Fire (redesigned) | **pass (situational)** | Offensive suppression of an answering AT: +1.7…+2.0 Supply-eq.; defensive shield of AT+Rifle vs Strv+Strf: +1.0…+2.9 (card costs 2). −40 % gave +1.0…+2.8 | Worth roughly its cost when timed on a real fight; no value without a fight (effect needs targets) |
| M08 Two-lane pressure | unverified | — | scripted scenario still to build |
| M09 Fairness & lifecycle | **pass** | mirror tests incl. a full bot-vs-bot mirrored match (`bot.test.ts`); replay 40/40; seat check same-deck 31 vs 27 (no bias) | |
| M10 Mobile readability | unverified | — | human |

T01–T16: not started (full roster not in scope until MVP gates pass).

## Directional counter matrix
All cells `unverified`.

## Human playtests
None yet.

## Bot-vs-bot lab (2026-12-02, `npm run lab`, 20 seeds, bal-0.2.0, sim-0.2.0)
Reasons: outposts 13, overtime_outpost 4, tiebreak_damage 3, draw 0. Combined Arms beat Counter & Tempo in ~17/20 (both seat orders).
**Interpretation (directional only):** Counter & Tempo carries Draken and both decks carry a sortie that has no effect until TECH-4, and the bot does not use counters deliberately. Not a balance conclusion. Peak simultaneous entities 9–13. Simulation tick p50 0.005 ms, p95 0.010 ms (Node 24, container). Replay checksums matched in 20/20.

### Lab rerun after critic round 2 (seat-swapped pairs, 20 seeds × 2)
Seats: 20/20 wins each (no seat bias). Combined Arms 34/40 vs Counter & Tempo. Reasons: tiebreak 21, outposts 11, overtime_outpost 8. Critic's ablations (40 seeds) indicate the gap comes from weak Jeep/Mines/Bunker value at least as much as from inert sorties (Draken/Viggen until TECH-4). Pacing note: role targeting made defence stronger; 21/40 bot matches now go to the damage tiebreak → watch in human tests (TECH-3).

## Bot-vs-bot lab (sim-0.3.1, counter-aware mirror-invariant bot, 20 seeds × both seats; `docs/balance/lab-latest.txt`)
Reasons: tiebreak_damage 33/40, outposts 4, overtime_outpost 3. Combined Arms 28/40. Replay 40/40, stuck units 0–1/40 matches (was 8/40 before the deadlock fixes). Seat check (`tools/seat-check.ts`, same deck both sides): 31 vs 27 wins — no seat bias.
**Main open risk: pacing.** With a defensively competent bot, 80 % of matches reach the damage tiebreak; Outposts rarely fall. Combined with M05b/M06/M07 this says defence (structures) dominates and utility cards add little. This must be validated with human matches before tuning structures, because the bot under-commits by design. The lab is a weak balance signal (critic round 3: swapping single cards moves CA's rate by ±20 %).
Tools: `tools/scenarios.ts`, `tools/balance-lab.ts`, `tools/seat-check.ts`, `tools/sweep.ts`.
