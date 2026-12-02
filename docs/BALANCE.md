# BALANCE — version `bal-0.2.0`

All numbers in `packages/content/src/balance.ts` are initial hypotheses. Combat (TECH-2) uses explicit per-weapon damage profiles by target class (infantry / light / armor / air / structure); a missing class is a target-mask exclusion, never a hidden multiplier. Ground-only weapons cannot hit air; sorties are not targetable until TECH-4.

Change log: bal-0.2.1 — bunker range 3.8→4.3; role-based targeting (simulation). bal-0.2.0 — weapons added; Anti-armor vs light lowered 140→110 so cheap light vehicles punish exposed AT (M02 failed with 140: AT out-ranged and killed the jeep first).

## MVP scenario status
| Test | Status | Evidence |
| --- | --- | --- |
| M01 Core armor trade | **pass (isolated duel)**, conditional in lanes | `combat.test.ts`: AT (3) kills unsupported Strv 121 (5) at early and late response, AT survives; with a rifle screen the AT still engages the tank (role targeting) and the protected tank wins. Real-lane + structure-support variants and timing distribution: TODO |
| M02 Reverse answer | **pass (isolated duel)** | Jeep, Strf 9040 and Rifle each kill exposed AT and survive |
| M03 Air triangle | **pass (isolated)** for persistent air | Tank cannot target Hind (mask); Hind kills exposed rifles; Gepard kills Hind and survives; Strv 121 kills isolated Gepard. Draken part waits for TECH-4 |
| M04 Jet timing | unverified | sortie lifecycle skeleton only; no strike/interception |
| M05 Cooperation | unverified | — |
| M06 Defensive utility | conditional | Mines: one vehicle-only hit (550) then consumed, ≤1 mine per vehicle per tick, infantry passes; bunker cannot hit air; bunker range raised so it trades with armor (armor still wins by design). Value tests vs cheap pressure in real lanes: TODO |
| M07 Boost timing | conditional | Covering Fire: measured +20% speed inside area, expires (no stacking by construction: set membership). Value-in-push test: TODO |
| M08 Two-lane pressure | unverified | — |
| M09 Fairness & lifecycle | **pass** | Mirrored armies with combat: 24 random armies spawned in BOTH orders stay mirrored (structure hp, outcome); fixed 4-unit army mirrored every tick for 2000 ticks; forward deploy through the command path (both slots); HQ win at end of tick; simultaneous HQ → draw; overtime first Outpost wins; Outpost → forward deploy (lane-specific); re-path to HQ; rematch (net + browser); replay with combat reproduces checksums/result |
| M10 Mobile readability | unverified | greybox captures only; no human test |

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
