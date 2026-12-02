# ART DIRECTION

Locked direction from brief v0.6/v0.7: **Stylized Military Miniatures** — Clash Royale rendering complexity/readability, Wargame military identity.

## Reference index (`main-ref/visual/`)
| ID | File | Kind | Status |
| --- | --- | --- | --- |
| V01 | `V01_candidate_supplied_2026-12-02.png` | Generated concept supplied by owner | **Candidate — not approved** |
| V02–V07 | — | — | not started (must derive from approved V01) |

### V01 candidate review against the written rules (rules take precedence)
| Rule | Candidate | Note |
| --- | --- | --- |
| Two bridges, symmetric lanes, no capture markers | ✅ | |
| Camera 70–80° ortho, almost zero yaw | ❌ ≈50–55° look | Implementation uses 70°. Owner: keep rule or amend? |
| No national/political emblems as team markers | ❌ Soviet star / hammer-and-sickle on enemy HQ & flag | Not adopted; neutral team panels used |
| Scale: aircraft only modestly larger than tanks | ✅ roughly | |
| HUD: four cards, NEXT, SUPPLY 7/10 ten segments, timer 2:14 | ✅ | Implemented in the same arrangement |
| Unit identity | Strv 121, Strf 9040, Gepard, Viggen, Hind, riflemen present | Greybox equivalents implemented |

## Implementation captures (engine, not concept art)
- `docs/captures/v01_bench_390x844.png` — presentation-only bench approximating the V01 moment (labelled on screen).
- `docs/captures/e2e_client_A_slot0.png`, `e2e_client_B_slot1.png` — real networked match, each client from its own side.
- `docs/captures/stress_bench_390x844.png` — profiling scene.

## Current conventions (provisional)
Camera 70° ortho, battlefield band 73% of height, HUD top 8% / bottom 19%. Tank ≈ 45–50 CSS px long at 390 px width (upper edge of 32–45 target), infantry group ≈ 25–30 px after 1.55× readability scale. Palette per brief. Own = blue, enemy = red + up/down chevrons; vehicles keep identical paint on both sides.
