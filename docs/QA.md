# QA — verification log

## 2026-12-02 (TECH-0/TECH-1 round 1)
| Suite | Command | Result |
| --- | --- | --- |
| Typecheck (all packages) | `npm run typecheck` | pass |
| Simulation unit | `npm test` | 16/16 pass |
| Network integration (real server + SDK clients) | `npm run test:net` | 12/12 pass |
| Browser E2E (2 contexts, bot, visual, stress) | `npm run test:e2e` | 4/4 pass |
Environment: Linux container, Node 24.22.3, Chrome for Testing 158 headless, SwiftShader WebGL.

## Performance
See `docs/ENGINE.md` baseline. Software rendering only; no device numbers.

## Defects / known issues
- Stress bench (presentation-only) shows overlapping units because the bench has no separation; real local avoidance arrives in TECH-2.
- Card portraits crop wide vehicles at narrow card widths (cosmetic).
- Per-unit draw calls ~3 (rings/chevrons not instanced).
- Android build blocked (SDK); iOS not attempted.

## Independent review
See the "Critic findings" section appended after each round.
