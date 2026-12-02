# BALANCE — version `bal-0.3.0`

All numbers in `packages/content/src/balance.ts` are initial hypotheses. Combat (TECH-2) uses explicit per-weapon damage profiles by target class (infantry / light / armor / air / structure); a missing class is a target-mask exclusion, never a hidden multiplier. Ground-only weapons cannot hit air; sorties are not targetable until TECH-4.

Change log: bal-0.3.0 — Strf 9040 is an armored target class (AT is its timing-dependent answer; rifles barely scratch it), hp 900→820, dmg vs infantry 70→60 and vs light 70→55; Covering Fire tags units inside its area for its 3 s lifetime (was: only while inside). bal-0.2.1 — bunker range 3.8→4.3; role-based targeting (simulation). bal-0.2.0 — weapons added; Anti-armor vs light lowered 140→110 so cheap light vehicles punish exposed AT (M02 failed with 140: AT out-ranged and killed the jeep first).

## MVP scenario status (TECH-3, bal-0.3.0)
Evidence: `docs/balance/scenarios-bal-0.3.0.md` (+ `.json`), produced by `npx tsx tools/scenarios.ts`: real lanes with structures firing, legal placements asserted, response timing **early / on the bridge / crossed / late (attacker already at the Outpost 5 s)** × 3 lateral × 2–3 depths. Outcome = defender's **net trade** in Supply-equivalents (attacker value destroyed − defender value lost − objective value: Outpost ≈ 8 Supply per 2500 hp, HQ ≈ 12 per 4000 hp) over a 40–50 s engagement window. The simulation is deterministic: each variant is one exact outcome, rates are over the variant mix, not random samples.

| Test | Status | Result | Notes |
| --- | --- | --- | --- |
| M00 baseline | info | Unanswered Strv 121 deals ≥ 500 Outpost dmg (takes it within 45 s); lone Jeep/Rifle do not | pacing reference |
| M01 Core armor trade | **pass** | 27/36 = **75 %** favourable (target 70–85 %) | Failures are the "early" (AT walks out unsupported) and some "late" responses — timing matters |
| M01b Protected armor | **pass** | 4/36 = 11 % for the same lone AT | Protecting armor with a screen visibly works; AT preferentially engages armor (role targeting) |
| M02 Reverse answer | **pass** (rifle, jeep), **conditional** (Strf 9040) | Rifle 36/36, Jeep 36/36, Strf 9040 12/36 (33 %) | Strf vs AT is a soft interaction by design after the IFV armor-class change (AT is the IFV's answer) |
| M03 Air triangle | pass (isolated, TECH-2) | — | Draken half waits for TECH-4 |
| M04 Jet timing | unverified | — | TECH-4 |
| M05 Cooperation | **pass** | Combined push (11) beats AT+Rifle (5): 12/12 | Stronger than lone armor as intended |
| M05b Cooperation vs comparable answer | **open / fail** | AT+Strf+Rifle (9) holds 0/12: units trade evenly (11 vs 9) but leftover attackers take 65–100 % of the Outpost | Flagged for human playtest: bunker/mines or opposite-lane pressure may be the real answers; do not over-tune on bot data |
| M06 Defensive utility | **pass** (bunker), **conditional** (mines) | Bunker vs 2×Rifle / 2×Jeep rush 12/12 each; armor beats bunker 6/6 (intended). Mines vs Strv 121 6/9 better than not answering; vs lone Jeep 0/9 | Outposts already punish lone cheap vehicles; mines are an armor tool (as the brief's matrix says) |
| M07 Boost timing | **pass (modest)** | Boosted push reaches the Outpost 0.6 s sooner (7.8→7.2 s, 9.8→9.2 s) | +20 % for 3 s is a small situational edge, not mandatory — matches brief intent; human test whether it is *felt* |
| M08 Two-lane pressure | unverified (scripted) | Lab: outcomes spread across reasons, no seat bias | Needs dedicated scenario + humans |
| M09 Fairness & lifecycle | **pass** | see TECH-2 evidence; replay 40/40 in lab | |
| M10 Mobile readability | unverified | — | human test |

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

## Bot-vs-bot lab after TECH-3 (counter-aware bot, bal-0.3.0, 20 seeds × both seats)
Reasons: outposts 12, hq_destroyed 8, overtime_outpost 3, tiebreak_damage 17. Seats 21/19. **Combined Arms 25/40 (62 %)** vs Counter & Tempo (was 85 %). Replay 40/40. Sim tick p50 0.007 ms, p95 0.022 ms.
Pacing risk: 42 % of bot matches reach the damage tiebreak (2200 hp Outposts only reduced this to 35 %). The bot is cautious by design; validate with human matches before changing structure values.
Tools: `tools/scenarios.ts` (report), `tools/balance-lab.ts` (bot lab), `tools/sweep.ts` (parameter sweeps; edit the list at the bottom).
