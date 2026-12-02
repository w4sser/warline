# ENGINE — locked stack, versions, boundaries, budgets

## Pinned versions (verified installing and running together, 2026-12-02)
| Layer | Package | Version |
| --- | --- | --- |
| Runtime | Node.js | 24 LTS (24.22.3 tested). Node 22 also passes tests, but Capacitor CLI 9 requires ≥ 24 |
| Package manager | npm workspaces | npm 10.9 (lockfile committed) |
| Language | typescript | 5.9.3 (strict, `noUncheckedIndexedAccess`). TS 6/7 available; not adopted until tooling is verified |
| Renderer | three / @types/three | 0.187.0 — `WebGLRenderer` (WebGL 2 only) |
| Client build | vite / @vitejs/plugin-react | 8.4.1 / 6.3.1 |
| UI | react / react-dom | 19.3.1 |
| Server | @colyseus/core, @colyseus/ws-transport, @colyseus/schema | 0.18.12, 0.18.5, 5.0.52 (express 5.3.0 via transport for /health, /metrics) |
| Client SDK | @colyseus/sdk | 0.18.10 |
| Validation | zod | 4.6.7 (Colyseus 0.18 peer) |
| Tests | vitest / @playwright/test | 5.1.2 / 1.65.2 |
| Mobile | @capacitor/core, cli, android | 9.0.0 |

Known version notes:
- vitest 4.1.x fails to install with npm 10 (arborist `edgesOut` peer-set bug with `@vitest/browser-playwright`); 5.1.2 installs cleanly.
- Colyseus 0.18 API used: `Room.onDrop/onReconnect/onLeave`, `allowReconnection(client, seconds)`, `setPrivate`, `schema()/t.*` builders (no decorators), SDK `Callbacks.get(room)`, `client.reconnect(token)`. `allowReconnection` throws while the room disposes; guarded.

## Package boundaries
- `packages/simulation` imports only `@warline/content`. No DOM, Three.js, sockets, timers, storage. API: `createMatch`, `setReady`, `submitCommand`, `step`, `forfeit`, `publicView`, `privateView`, `checksum`, `runReplay`.
- `packages/content`: arena, cards, balance, pure `checkPlacement`. Used by server (authoritative) and client (advisory preview only).
- `packages/protocol`: versioned messages + zod schemas; `PROTOCOL_VERSION = 1`.
- `apps/server`: Colyseus adapter — seat/slot resolution from session (never from payload), validation, sequencing, 20 Hz ticks, projections, bot, reconnect.
- `apps/client`: input → commands; authoritative state → Three.js/React. One renderer, one RAF loop; React does not re-render per moving unit.

## Simulation timing
- 20 ticks/s (50 ms). Server loop accumulates measured frame time, runs whole ticks, max 4 catch-up ticks per frame, drops and **records** any further backlog (`droppedTicks` in `/metrics`).
- Patch rate 50 ms (20 Hz). Client interpolates with a 110 ms buffer.
- All match time, Supply regen and lifetimes are tick-based. No render time in rules.

## Rendering budgets (hypotheses — measure on devices)
60 FPS target / stable 30 FPS lower tier; ~300k visible triangles; ~100 draw calls; DPR cap 1.5.

### Baseline (2026-12-02) — headless Chrome + SwiftShader (software). NOT device performance.
| Scene | Draw calls | Triangles | Frame p50 / p95 (software) |
| --- | --- | --- | --- |
| `?bench=v01` (8 units, full arena + HUD) | 39 | 24.9k | 50 / 83 ms |
| `?bench=stress` (41 moving units + sortie) | 142 | 41.4k | 67–83 / 100–117 ms |
Observations: static arena merged to 1 draw call (was 76 → 39 in V01). Per-unit cost is ~3 calls (body, ring, chevron) — instance rings/chevrons before content scales. Triangles far below budget.

## Mobile feasibility (TECH-0 / TECH-7)
| Item | State |
| --- | --- |
| WebGL 2 fallback screen | Implemented (`main.tsx`) |
| Context loss/restore | Handled (render paused, flag exposed) — not yet tested on device |
| Safe areas / 390×844 layout | Playwright mobile viewport only |
| Touch input | Playwright touch context + mouse drag; real touch untested |
| Background/foreground | Server continues; client reconnects via SDK / token on reload. Device untested |
| Capacitor Android | Config + generated project. **Build blocked**: Android SDK not installed (licence acceptance is an owner action) |
| Capacitor iOS | Not attempted: requires macOS/Xcode/signing |

### Device matrix
| Device | OS / WebView | GPU | Preset | DPR | Units/effects | Build | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| iPhone (owner), 2026-12-02 | iOS Safari (browser, not Capacitor) | Apple GPU | default | 1.5 (device 3) | `bench=v01`: 8 units, 39 calls, 24.9k tris | Pages build af99f70~ | **56 fps, p50 17.0 ms, p95 17.0 ms** (vsync-bound). Finding: supply row clipped by Safari toolbar → switched to `dvh` |
| same | iOS Safari | Apple GPU | default | 1.5 (device 3) | `bench=stress`: 41 moving units + sortie, 142 calls, 41.4k tris | 69b1ba8 | **58 fps, p50 17.0 ms, p95 17.0 ms** (vsync-bound). Draw-call budget (~100) exceeded without measurable cost on this device; still instance rings/markers for lower-tier phones |

Standalone device bench (no server): build with `VITE_BENCH_ONLY=1 npm run build -w @warline/client`; a hosted copy was published as a private claude.ai artifact ("WARLINE render bench") for phone profiling. Note: artifact viewer runs in a sandboxed iframe, so numbers are indicative.

To run locally on a device: `npm run dev`, open `http://<LAN-IP>:5173/?bench=v01&perf` and `?bench=stress&perf`, record the overlay numbers; for Android: `cd apps/client && npm run build && npx cap sync android && npx cap open android`.
