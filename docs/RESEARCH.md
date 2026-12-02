# RESEARCH — round 0 (stack validation + reference review)

Scope this round: validation of the locked stack (not engine selection) and review of the supplied references. Game-reference study (Clash Royale, C&C Rivals, World in Conflict, Wargame, Advance Wars) and historical/voice research are **not done yet** — scheduled before TECH-6/TECH-8.

## Stack findings
- Colyseus 0.18 (current) provides drop/reconnect hooks (`onDrop`, `onReconnect`, `allowReconnection`), SDK auto-reconnection, `simulateLatency()` for RTT tests, Standard-Schema message validation (zod 4 peer), `setFixedTimestep` (we use our own accumulator to record dropped ticks). Adopted.
- Three.js r187 `WebGLRenderer` is WebGL 2 only → explicit fallback screen.
- Capacitor 9 requires Node ≥ 24 → project moved to Node 24 LTS.
- Headless Chrome renders WebGL via SwiftShader: fine for functional/visual capture, meaningless for performance.

## Supplied references
- `Wargame_Royale.pptx`: 6 slides; slide 3 (three positions, tickets, capturable powerups, four categories), slide 4 (rank raises cost/stats), slide 5 (unit type list), slide 6 (MVP with three crossings). Per brief v0.7 these are historical candidates; baseline keeps two crossings, no powerups, no rank stats.
- V01 candidate image: see `docs/ART_DIRECTION.md` review.

## Decisions
Adopted: Colyseus schema + targeted private messages; tick-based rules; merged-geometry greybox. Deferred: StateView, glTF pipeline, Web Audio. Rejected: national emblems as team markers (from V01 candidate).

## Biggest unknowns (to resolve with prototypes)
1. Real-device WebView frame time with ~40 units + effects.
2. Camera angle vs silhouette readability on 390 px screens.
3. Whether 50 ms ticks + 110 ms interpolation feel responsive enough at 100–200 ms RTT for drag deployment.
