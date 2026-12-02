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
