# BALANCE — version `bal-0.1.0`

All numbers in `packages/content/src/balance.ts` are initial hypotheses. Combat stats (damage, range, interval, target masks) are **not implemented yet** (TECH-2/3).

## MVP scenario status
| Test | Status | Evidence |
| --- | --- | --- |
| M01 Core armor trade | unverified | needs combat (TECH-3) |
| M02 Reverse answer | unverified | needs combat |
| M03 Air triangle | unverified | needs AA/air combat (TECH-4) |
| M04 Jet timing | unverified | sortie lifecycle skeleton only; no strike/interception |
| M05 Cooperation | unverified | — |
| M06 Defensive utility | unverified | bunker/mines spawn and expire; no damage yet |
| M07 Boost timing | unverified | Covering Fire area spawns/expires; no speed effect yet |
| M08 Two-lane pressure | unverified | — |
| M09 Fairness & lifecycle | conditional | mirrored paths (unit test), invalid placement, overtime→draw, forfeit, immutable result: pass. HQ destruction / simultaneous destruction / rematch: not yet testable |
| M10 Mobile readability | unverified | greybox captures only; no human test |

T01–T16: not started (full roster not in scope until MVP gates pass).

## Directional counter matrix
All cells `unverified`.

## Human playtests
None yet.
