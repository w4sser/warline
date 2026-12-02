# BALANCE — version `bal-0.2.0`

All numbers in `packages/content/src/balance.ts` are initial hypotheses. Combat (TECH-2) uses explicit per-weapon damage profiles by target class (infantry / light / armor / air / structure); a missing class is a target-mask exclusion, never a hidden multiplier. Ground-only weapons cannot hit air; sorties are not targetable until TECH-4.

Change log: bal-0.2.0 — weapons added; Anti-armor vs light lowered 140→110 so cheap light vehicles punish exposed AT (M02 failed with 140: AT out-ranged and killed the jeep first).

## MVP scenario status
| Test | Status | Evidence |
| --- | --- | --- |
| M01 Core armor trade | **pass (isolated duel)**, conditional in lanes | `combat.test.ts`: AT (3) kills unsupported Strv 121 (5) at early and late response, AT survives. Real-lane + structure-support variants and timing distribution: TODO |
| M02 Reverse answer | **pass (isolated duel)** | Jeep, Strf 9040 and Rifle each kill exposed AT and survive |
| M03 Air triangle | **pass (isolated)** for persistent air | Tank cannot target Hind (mask); Hind kills exposed rifles; Gepard kills Hind and survives; Strv 121 kills isolated Gepard. Draken part waits for TECH-4 |
| M04 Jet timing | unverified | sortie lifecycle skeleton only; no strike/interception |
| M05 Cooperation | unverified | — |
| M06 Defensive utility | conditional | Mines: one vehicle-only hit (550) then consumed, infantry passes untouched; bunker cannot hit air; bunker/mines expire. Deadlock/value tests in real lanes: TODO |
| M07 Boost timing | conditional | Covering Fire: measured +20% speed inside area, expires (no stacking by construction: set membership). Value-in-push test: TODO |
| M08 Two-lane pressure | unverified | — |
| M09 Fairness & lifecycle | **pass** | Mirrored 4-unit armies with combat: mirrored positions + hp every tick for 2000 ticks; HQ win at end of tick; simultaneous HQ → draw; overtime first Outpost wins; Outpost → forward deploy (lane-specific); re-path to HQ; rematch (net + browser); replay with combat reproduces checksums/result |
| M10 Mobile readability | unverified | greybox captures only; no human test |

T01–T16: not started (full roster not in scope until MVP gates pass).

## Directional counter matrix
All cells `unverified`.

## Human playtests
None yet.

## Bot-vs-bot lab (2026-12-02, `npm run lab`, 20 seeds, bal-0.2.0, sim-0.2.0)
Reasons: outposts 13, overtime_outpost 4, tiebreak_damage 3, draw 0. Combined Arms beat Counter & Tempo in ~17/20 (both seat orders).
**Interpretation (directional only):** Counter & Tempo carries Draken and both decks carry a sortie that has no effect until TECH-4, and the bot does not use counters deliberately. Not a balance conclusion. Peak simultaneous entities 9–13. Simulation tick p50 0.005 ms, p95 0.010 ms (Node 24, container). Replay checksums matched in 20/20.
