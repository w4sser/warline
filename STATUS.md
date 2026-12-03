# STATUS — WARLINE

_Last updated: 2026-12-02 (TECH-4 air). Brief: v0.7 (`docs/WARLINE_GAME_DESIGN_v0.7.md`)._

## Current milestone
**TECH-0 — partially complete (device + native gates blocked).** **TECH-1 — automated gate passed** (local server; no separate-device test yet).
**TECH-2 — automated gate passed after critic round 2** (combat, objectives, forward deploy, victory paths, rematch, human-vs-human and bot; 1 critical + 7 important defects found and fixed). Human playtest of the thin match pending.
**TECH-3 — evidence complete, balance targets partly unmet** (critic round 3 withdrew the first numbers; methodology v2 and 3 simulation fixes). Pass: M01 within a ~15 s response window, M01b, M02 Strf, M05, mines vs armor, fairness. Covering Fire redesigned (owner decision: shield/suppress) → M07 situational pass. Fail/open: M02 Rifle, M05b, Bunker value, pacing (80 % tiebreaks with bots). Next decisions need human matches.
**TECH-4 — automated gate passed (critic round pending).** Sortie state machine (`packages/simulation/src/sortie.ts`): public warning (Viggen 2 s, Draken 0.8 s) → straight pass from owner's baseline → Viggen releases exactly once over the marked area (never HQ, Outposts allowed); Draken intercepts one air target within 3 m of its point during a 1.5 s hold window (strike sorties first, then sorties, then helicopters); interception before release cancels; exact-tick ties go to interception (also queued AA damage); Gepard can shoot sorties in flight, structures never. 11 new sortie tests, bot uses Draken vs announced strikes / helicopters and Viggen vs clusters. Scenarios: M03 Draken vs Hind 58 % (timing-window card: 3–6 s good, too early/late misses), Gepard vs Hind 100 %, M04 Viggen vs holding cluster 100 % (vs a moving push it mostly misses — intended telegraph). Client: strike blast ring, intercept flash, toasts.
TECH-4 critic round done (2 important + 7 minor fixed).
**Owner playtest round 1 (2026-12-02):** two human matches, both draws, fights rarely reached towers. Changes (bal-0.6.0): placement snapping, Viggen anywhere, Artillery Barrage card, weaker/shorter-range towers, faster Supply, sudden-death overtime, mines/bunker buff, bridgehead/river re-path fix (lab stuck units 1→0). Bot lab: 10/40 decided in regulation (was ~5/40), 21 sudden death, 0 draws in last run. Open: combinedArms mirror shows s0 222–178 over 400 matches — present before these changes too, needs investigation.
Owner round 2: double Supply in overtime, weakest-structure tiebreak (lab: 0 draws/40), short room codes, custom deck builder. Measured root cause of mid-map stalls: 62–65 % of unit shots cross the river, 3–4 % hit structures (owner declined win-condition/chip for now). Open: seat skew in bot lab (13–27 this run; seat-check 222–178 the other way) — investigate.
Owner round 3 (bal-0.7.0): unit duels ×2.5, Strv 121 targets buildings, tower chip from Viggen/Barrage incl. HQ, Draken gun-run fallback, towers vanish into debris, card frames v2 + art pipeline, bot seat bias fixed. Lab: 27/40 decided in regulation (was ~8), 1 draw, shots at towers 15 % (was 3 %), across river 36 % (was 65 %). Watch: Combined Arms 14.5/40 vs Counter & Tempo; net tests time out under heavy parallel load (pass alone).
Meta slice 1 (2026-12-03): FTUE bot levels + auto ramp, red no-deploy overlay + lane-open toast, Collection/codex for all 13 cards (sourced), local unlock track, deck builder respects unlocks, unlock reveal on the result screen. 77 unit + 29 net + 5 e2e green.
**Menu UI slice (handoff v1.0, 2026-12-03):** UI Foundation (tokens, kit icons, buttons, native-dialog bottom sheets, notices, loading/empty states), five-tab shell, Battle Home B01–B05 (mode sheet with honest unavailable modes, private create/join sheet, real connection errors + retry, restyled waiting room), Decks D01–D05 (switcher, 2×4 deck, detail sheet, replacement transaction both ways, search/filter/sort, coverage warnings, autosave, reset), reusable 3:4 GameCard with 8 candidate portraits and neutral fallbacks. Battle HUD untouched. This does not pass or reorder any TECH gate (TECH-0 device/native still partial; human playtest gate open).
Next: owner review of the menu at phone size; decide unlocks-vs-free conflict; art: model-render portraits + hero; then TECH-5 content.

| Gate | State | Evidence |
| --- | --- | --- |
| TECH-0 Stack/repo | ✅ Done | npm workspaces, strict TS, committed lockfile, pinned versions (`docs/ENGINE.md`), root commands documented in README |
| TECH-0 Three.js portrait scene | ✅ Done (greybox) | `?bench=v01`, `?bench=stress`; captures in `docs/captures/` |
| TECH-0 Baseline profiling | ⚠️ Partial — first real device: iPhone Safari: V01 bench 56 fps, stress bench (41 units, 142 calls) 58 fps, p95 17 ms both (vsync-bound). Lower-tier/Android devices still pending. | Software-WebGL (SwiftShader) only: V01 39 draw calls / 24.9k tris; stress 41 units 142 calls / 41.4k tris. **Frame times are NOT device performance.** No real-device numbers yet |
| TECH-0 Capacitor smoke | ⚠️ Blocked | Capacitor 9 config + Android project generated; Gradle build blocked: Android SDK not installed (licence acceptance needs the owner). iOS needs macOS/Xcode. No device coverage |
| TECH-1 Two real clients, one room | ✅ Pass | `apps/server/test/multiplayer.test.ts` (19 tests, real SDK clients) + `tests/e2e/multiplayer.spec.ts` (two independent browser contexts, both slots deploy via UI) |
| TECH-1 Server tick / validated command / public + private state | ✅ Pass | 20 Hz fixed tick, `deploy` command validated (zod + simulation), schema public state, targeted private messages |
| TECH-1 Reconnect / resync | ✅ Pass | Token reconnect + ack replay, stale-input rejection, input gating, page reload mid-match (browser E2E), seat takeover semantics, grace-expiry forfeit, lobby leave, room teardown |
| TECH-1 Separate devices over LAN | ⏳ Pending | Requires owner hardware |

## Online
- Client: GitHub Pages (`w4sser/warline`, workflow `CI and Pages`). Server: Render blueprint `render.yaml`. Client↔server via repo variable `WARLINE_SERVER_URL`.

## Finished this round
- Monorepo, content (12 MVP cards, arena, balance hypotheses, shared placement legality), headless simulation (lifecycle, Supply regen incl. last-minute acceleration, seeded deck cycle, atomic deploy, dedupe, lane movement, sortie warning/pass/exit state machine, emplacement/mine/effect expiry, overtime/tiebreak/draw/forfeit, checksums + replay).
- Colyseus room: private create/join by code, bot room, ready/countdown, per-player private projection, acks with reasons, rate limit, reconnect grace (30 s hypothesis), forfeit, immutable result, tick metrics (`/metrics`), version check (`/health`).
- Client: portrait 9:16 frame, fixed 70° orthographic camera rotated per slot (canonical coordinates), greybox stylized arena + 12 procedural unit silhouettes, ownership rings + shape-coded chevrons + health bars, interpolation (110 ms buffer), drag-and-drop and tap/tap deploy with local preview (advisory), pending markers, rejection toasts, real connection banners, card portraits rendered from the same models, perf overlay.

## Active ownership
Single agent (lead/integrator) + one independent critic review per round (round 1: 6 important defects found and fixed — see `docs/QA.md`). No parallel builder agents this round.

## Blockers
1. Android SDK licence acceptance / installation — owner action (or run `npx cap sync android && ./gradlew assembleDebug` locally).
2. iOS build — requires macOS + Xcode + signing.
3. Real phones for profiling and two-device LAN test.
4. V01 reference **not approved**: supplied candidate conflicts with written rules (see `docs/ART_DIRECTION.md`).

## TECH-2 (2026-12-02)
| Item | Evidence |
| --- | --- |
| Combat: per-weapon damage profiles, target masks, range/interval, role-based deterministic targeting (mirror-invariant), two-phase order-independent movement, simultaneous damage | `packages/simulation/src/combat.ts`, `combat.test.ts` |
| Structures fire (ground + weak low-air), Outpost destruction → count, forward deploy in that lane, re-path to HQ | unit tests |
| Victory: HQ end-of-tick, simultaneous HQ draw, regulation Outposts, overtime first Outpost, tiebreak | unit tests + lab |
| Separation, structure footprints, river/bridge constraint | unit test |
| Mines, Bunker, Covering Fire bounded effects | unit tests |
| Rematch in room (both agree; bot auto) | net test + browser E2E |
| Client: tracers, muzzle/impact flashes, destruction bursts, rubble, deployment-zone overlay incl. forward lanes, rematch UI | browser E2E captures |
| Thin match human-vs-human + bot | two-context E2E, bot E2E to result + rematch |

## Priorities (next)
1. Human playtest of the thin match (owner + 1 opponent on the hosted build).
2. TECH-3/TECH-4 scenarios; then real-device runs of `?bench=v01&perf` and a LAN match; fill the device matrix.
3. Reduce per-unit draw calls (instanced rings/markers) before content grows.
4. Second critic round on TECH-2 (and re-check of round-1 fixes).

## Unresolved risks
- Camera angle: brief locks 70–80°, supplied V01 candidate reads ≈50–55°. Readability of vehicle sides at 70° is weaker. Owner decision needed.
- Client bundle 1.1 MB raw / ~300 KB gz (Three.js dominant) — acceptable now, watch for mobile load.
- No combat yet: TECH-1 matches end in a draw by design.
