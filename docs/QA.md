# QA — verification log

## 2026-12-02 (TECH-0/TECH-1 round 1)
| Suite | Command | Result |
| --- | --- | --- |
| Typecheck (all packages) | `npm run typecheck` | pass |
| Simulation unit | `npm test` | 18/18 pass |
| Network integration (real server + SDK clients) | `npm run test:net` | 19/19 pass |
| Browser E2E (2 contexts, bot, visual, stress) | `npm run test:e2e` | 4/4 pass; two-client spec 6/6 consecutive runs after flake fix |
Environment: Linux container, Node 24.22.3, Chrome for Testing 158 headless, SwiftShader WebGL.

## Performance
See `docs/ENGINE.md` baseline. Software rendering only; no device numbers.

## Defects / known issues
- Stress bench (presentation-only) shows overlapping units because the bench has no separation; real local avoidance arrives in TECH-2.
- Per-unit draw calls ~3 (rings/chevrons not instanced).
- Android build blocked (SDK); iOS not attempted.

## Independent review
See the "Critic findings" section appended after each round.

## Critic findings — round 1 (independent agent, 2026-12-02) and resolution
| # | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| 1 | Important | `/metrics` listed room ids = private join codes; intruder could join a private room | Fixed: endpoint off by default (`WARLINE_METRICS=1`), anonymous payload. Test: 404 by default |
| 2 | Important | Commands after the result silently dropped (no ack); test accepted that | Fixed: `phase` rejection for every post-result command. Unit + net tests now strict |
| 3 | Important | Acks lost while disconnected; SDK queued input applied seconds later; client pending never expired | Fixed: per-seat recent-ack replay on reconnect; `seenTick` staleness rejection (> 40 ticks); client blocks input unless connected; pending expires after 5 s. Tests added |
| 4 | Important | Lobby leave after both joined produced a fake DRAW and locked room | Fixed: waiting-phase leave frees the seat, discards the un-started match, unlocks. Test: new player joins and starts |
| 5 | Important | 256-entry dedupe memory let an old accepted id re-charge/re-spawn; replay mismatch | Fixed: ids unique for the whole match (cap 4000 → `command_limit`). Unit test with 300 junk commands |
| 6 | Important | Room never torn down after result | Fixed: disconnect after linger (60 s default). Test asserts both clients leave and room disposes |
| 7 | Minor | Malformed payloads bypassed rate limit; reason always `invalid_coordinates` | Fixed: rate limit first; `malformed` vs `invalid_coordinates` |
| 8 | Minor | Countdown hard-coded 180 s; wrong forfeit text for loser; no content-version check; entity onChange subs leaked; interpolation snap after idle | All fixed |
| V | Important | Units ≈2× V01 pixel targets; card names clipped; perf overlay covered HQ | Fixed: match-LOD scale (vehicles 0.68, jets 0.66, infantry 0.82); cost badge moved top-right; overlay moved |
| T | Test gaps | Weak leak test; slot-1 UI deploy untested | Leak test now runs after acks/rejections and checks all message payloads; E2E deploys from slot 1 via its rotated camera |
Additional defect found while fixing: fast drag could be misread as a tap (listener re-attach race) → ref-based drag handling.
Remaining from critic (accepted / deferred): server-recorded replays not yet validated; no browser tests for latency/version mismatch/rematch; StrictMode paths only exercised in dev; `phase`-rejected ids are consumed (clients always mint fresh ids).

## Critic findings — round 2 (TECH-2, independent agent, 2026-12-02) and resolution
| # | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| C1 | Critical | Forward deploy never enabled on the server (processCommand ignored fallen outposts); unit test only exercised the pure function | Fixed: lanes derived from authoritative structures in `processCommand`; forward area limited to mobile ground cards (design decision); test through `submitCommand` for both slots and card kinds |
| I1 | Important | Units deployed behind their own Outpost/HQ stuck forever | Fixed: lane path sidesteps own structures; test for Outpost and HQ, both slots |
| I2 | Important | Mirror fairness broke when one slot's units were spawned first (34/60 random armies diverged) | Fixed: two-phase movement from a start-of-tick snapshot, simultaneous separation, sign-symmetric dyadic quantization (exact sums), mirror-invariant tie-breaks, owner-frame lane choice at x = 0. Test: 24 random armies in both orders, 0 divergence |
| I3 | Important | Static shooters locked onto targets in the hysteresis band they could not hit | Fixed: shooting always reacquires within weapon range; statics never use hysteresis. Test |
| I4 | Important | Pure nearest targeting (AT shot a rifle screen instead of the tank) | Fixed: role-based preference derived from each weapon's own damage table, structures last, in-range first. Test: AT engages the tank; protected tank + screen win |
| I5 | Important | Bunker outranged by everything armored, never fired | Range 3.8 → 4.3 (hypothesis). Armor is still meant to beat bunkers |
| I6 | Important | Sideways teleports near the river from x-clamping | Fixed: off-bridge units are pushed back along z onto their bank. Test bounds per-tick displacement |
| I7 | Important | Rematch deadlock after a drop | Fixed: rematch request cleared on drop. Net test |
| m | Minor | Duplicate result ids across rematches; matchNumber unused; mines stacking on one vehicle / dead victims; string id tie-break; asymmetric exact-overlap; overlay for ownArea; shared FX cap | All fixed (matchId includes match number; client resets on matchNumber; ≤1 mine per vehicle per tick and no doomed victims; numeric/mirror tie-breaks; per-kind FX caps) |
Claims corrected in STATUS/BALANCE accordingly. Lab now plays every seed from both seats.

## Critic findings — round 3 (TECH-3 evidence, 2026-12-02) and resolution
| # | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| C1 | Critical | M01 75 % was an artifact of the timing grid (late trigger fired after the Outpost fell; placement irrelevant) | Methodology v2: delays in seconds 0–30 s, per-delay breakdown, response window, distinct-outcome count |
| C2 | Critical | 66 illegal placements and unspawned responses counted in rates | Illegal placements excluded before simulation and reported; responses always spawn by time |
| C3 | Critical | Criteria ignored the unanswered baseline | Two metrics (positive trade, beats baseline); each target names its metric |
| I1 | Important | Units deadlocked on shared waypoints (8/40 lab matches) | Arrival radius + hold radius; slide around emplacements; emplacement clearance rule. Tests fail without the fix. Lab stuck units 0–1 |
| I2 | Important | IFV armor class broke M02 and the claimed fix was overstated | Reverted; Strf stat nerf kept; claim corrected |
| I3 | Important | Bot skipped deep threats (clamped placement illegal) | Candidate-point fallback; test at depths 4.8–11 |
| I4 | Important | Bot answered only the lead unit's class; could be baited from across the river | Answers the highest-value class; ignores units not crossing; tests |
| I5 | Important | Covering Fire has no value | Recorded as fail; redesign needs owner decision |
| I6 | Important | Lab is a weak balance signal | Stated in BALANCE.md; seat-check tool added; bot made mirror-invariant; full mirrored bot match test |
| m | Minor | boostTagged not in checksum; claims in docs | Added to checksum; docs rewritten |

## Menu UI slice (2026-12-03, handoff v1.0)
Commands: `npm run lint` (tsc -b), `npx vitest run` (unit 82 incl. 7 deck-model tests; net 29), `npx playwright test` (Chrome + SwiftShader, phone-390 project).
- Menu flows (`tests/e2e/menu-flows.spec.ts`): tab order/default/placeholders/scroll retention; slot-first and library-first replacement, autosave toast, duplicate rejection, cancel, reload persistence, reset; deck switching, search, category filter, Supply sort, empty state; locked-deck reason + action; unknown room code → real server error + Retry; private room create → 5-char code → leave; ≥44 px targets.
- Existing flows still pass through the new shell: two-client private match + reconnect, bot match + rematch, collection.
- Captures (`docs/captures/ui/`): 360×640, 390×844, 430×932 for battle, mode sheet, private sheet, decks, decks library (scrolled to end), card detail, collection, shop; desktop 1280×800 battle + decks; lobby 390×844. Automated check: no horizontal overflow in shell content or sheets at the three sizes.
- Accessibility: native `<dialog>` sheets (focus trap, Escape, focus return), labelled icon buttons, aria-current on tabs, aria-pressed / radio semantics, visible focus outline, reduced-motion disables transitions/animations. Not yet: screen-reader pass with VoiceOver/TalkBack.
- **Not done:** real iOS/Android device check of the new menus (safe areas verified only via CSS env() and emulation), keyboard-on-screen resize on a real phone, performance on device. Portrait art is temporary.

## 2026-12-03 — Step 1 polish
- typecheck ✓, unit/net 111/111 ✓, e2e 17/18 in parallel; multiplayer two-client test passes alone (known parallel-load flake).
- Captures: docs/captures/v01_bench_390x844.png, docs/captures/fx_bench_390x844.png.
- To verify on device: https://w4sser.github.io/warline/?bench=v01&perf (report fps).

## 2026-12-04 — Stress bench after GLB units
- SwiftShader (not device perf): 41 units, 3.6 fps, 235 draw calls, 134k tris. Draw calls exceed the AD hypothesis (~100): each GLB unit is 2–3 meshes (+ shadow pass). Needs a real-device check (`?bench=stress&perf`); mitigation if needed: per-card instancing of hulls, merged static turret for distant/idle units, or shadows off for units at quality level 1.
- Stress test threshold relaxed to 60 frames / 90 s (software rendering only).
