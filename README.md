# WARLINE

Mobile-first, server-authoritative 1v1 combined-arms arena game (prototype). Design brief: `docs/WARLINE_GAME_DESIGN_v0.7.md`. Current state: `STATUS.md`.

## Requirements
- Node.js **24 LTS** (`.nvmrc`; Capacitor 9 requires ≥ 24), npm 10+
- Chrome/Chromium for browser E2E (`CHROME_PATH` overrides `/usr/bin/google-chrome` on Linux)

## Commands (repo root)
| Command | What it does |
| --- | --- |
| `npm install` | Install all workspaces from the committed lockfile |
| `npm run dev` | Authoritative server (`ws://<host>:2567`) + Vite client (`http://<host>:5173`) |
| `npm run typecheck` | Strict TypeScript across all packages |
| `npm test` | Headless simulation unit tests (Vitest) |
| `npm run test:net` | Real Colyseus server + real SDK clients over WebSocket |
| `npm run test:e2e` | Playwright: two independent browser contexts + visual/profiling captures |
| `npm run build` | Production client build + server typecheck |

## Playing locally
1. `npm run dev`
2. Phone/desktop A: open `http://<your-LAN-IP>:5173`, **Create private match**, share the room code.
3. Phone/desktop B: open the invite link (or enter the code), **Join**, both press **Ready**.
4. Or choose **Training vs bot** (server-side bot, clearly labelled, same rules).

Phones connect to the server at the same hostname they loaded the page from (port 2567). Override with `VITE_SERVER_URL` at build time or `?server=ws://host:port`.

Dev-only render benches (presentation only, no gameplay): `/?bench=v01&perf`, `/?bench=stress&perf`.

## Layout
```
apps/client       Vite + React HUD/menus + Three.js renderer, input, net session (never authoritative)
apps/server       Node + Colyseus room: validation, sequencing, ticks, projections, bot, reconnect
packages/content  Arena geometry, card rules, balance data, pure placement legality
packages/simulation  Headless fixed-step rules (no DOM/Three/sockets), projections, replay/checksum
packages/protocol Versioned wire contract + zod runtime validation
tests/e2e         Playwright specs
docs/             Design, decisions, networking, engine, balance, QA, captures
main-ref/         Visual reference candidates (not approved) and source brief
```

## Online (GitHub Pages + Render)
- **Client:** `.github/workflows/pages.yml` tests and deploys `apps/client/dist` to GitHub Pages on every push to `main` (Settings → Pages → Source: *GitHub Actions*).
- **Server:** `render.yaml` blueprint (Render → New → Blueprint → this repo). Free tier sleeps when idle.
- Connect them: repository variable `WARLINE_SERVER_URL = wss://<your-service>.onrender.com`, then re-run the workflow. Any page can also override with `?server=wss://…`.
- Render bench without a server: `<pages-url>/?bench=v01&perf`.
