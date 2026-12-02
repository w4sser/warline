# STATUS — WARLINE

_Last updated: 2026-12-02 (after critic round 1). Brief: v0.7 (`docs/WARLINE_GAME_DESIGN_v0.7.md`)._

## Current milestone
**TECH-0 — partially complete (device + native gates blocked).** **TECH-1 — automated gate passed** (local server; no separate-device test yet).
Next: TECH-2 thin end-to-end match (combat, Outpost/HQ destruction, rematch).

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

## Priorities (next)
1. TECH-2: combat (target masks, damage, range, deterministic targeting), Outpost/HQ destruction + forward deploy zone, victory paths, rematch, M09 lifecycle tests.
2. Real-device runs of `?bench=v01&perf` and a LAN match; fill the device matrix.
3. Reduce per-unit draw calls (instanced rings/markers) before content grows.
4. Second critic round on TECH-2 (and re-check of round-1 fixes).

## Unresolved risks
- Camera angle: brief locks 70–80°, supplied V01 candidate reads ≈50–55°. Readability of vehicle sides at 70° is weaker. Owner decision needed.
- Client bundle 1.1 MB raw / ~300 KB gz (Three.js dominant) — acceptable now, watch for mobile load.
- No combat yet: TECH-1 matches end in a draw by design.
