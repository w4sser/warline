# NETWORKING

## Room lifecycle
1. `client.create("warline", { protocolVersion: 1, mode: "private" | "bot", name?, deck? })` → private room (`setPrivate(true)`), joined only by code (`roomId`).
2. Second player `client.joinById(code, {...})`. `maxClients` 2 (private) / 1 (bot; bot occupies slot 1 server-side).
3. When both seats are filled the simulation match is created (decks frozen, seed chosen server-side) and the room is locked.
4. Each player sends `ready`; both ready → 3 s countdown → regulation → (overtime) → ended.
5. Rematch: each human sends `rematch`; when all humans agree (bot seats auto-agree) the room starts a new match with the same seats/decks and a new server seed, `matchNumber` increments and the teardown timer is cancelled.
6. Result is written once (`resultId = <roomId>:<tick>`) and is immutable. Clients are disconnected 60 s after the result (linger, hook-configurable) and the room disposes (tested).

## Authority / visibility (implemented)
| Data | Where | Who receives |
| --- | --- | --- |
| Clock, phase, RNG/seed, Supply, deck order, hand, spawns, movement, lifetimes, result | Server simulation | — |
| Entities (id, owner, card, position, heading, hp, state, telegraph target, state end tick), structures hp, players (name, connected, ready, bot flag, outposts destroyed), result | Colyseus schema state | Both |
| Hand, next card, exact Supply, regen progress/interval | `private` message to the owning session only | Owner |
| Acks (accepted/rejected/duplicate + reason + tick) | `ack` to the sender only | Sender |
| Rule events (phase, deployed, expired, sortie_warning, match_end) | `events` broadcast — only already-public facts | Both |
`/metrics` is disabled by default (`WARLINE_METRICS=1`) and anonymous — room ids are join codes.
Test-only server hooks can also come from the `WARLINE_TEST_HOOKS` environment variable (used by Playwright for 20 s matches); never set in production.
Server-only configuration (seed, reconnect seconds, timing overrides, bot reaction) comes from server-side `RoomHooks` (tests/dev), **never** from client create/join options (strict zod schema rejects unknown keys).

## Canonical coordinates
Metres, XZ ground plane, slot 0 owns z < 0, slot 1 owns z > 0, arena point-symmetric. Clients rotate the camera 180° for slot 1; pointer → ray → ground plane yields canonical coordinates directly. Legality is never derived from pixels. Mirror test: identical mirrored commands produce mirrored paths for 400 ticks.

## Commands
`deploy { commandId (1–64 chars), cardId (≤32), x, z (finite), clientTick? (diagnostic) }` — strict schema, unknown fields rejected.
Validation order: per-seat token bucket (every deploy message, valid or not) → schema (`malformed` / `invalid_coordinates`) → staleness (10/s, burst 10) → queued → at next tick: dedupe → phase → finite coords → card exists → in hand → Supply → placement. On accept, Supply, rotation, entity and public telegraph commit atomically in the same tick. Command ids are unique for the whole match (cap 4000 per player → `command_limit`); a duplicate returns `duplicate` with the original outcome and never re-charges or re-spawns. Colyseus `maxMessagesPerSecond = 60`, WebSocket `maxPayload` 16 KB.

## Reconnect
- Drop → seat reserved for **30 s** (hypothesis), match clock and units continue, opponent sees "Opponent disconnected".
- SDK auto-reconnect on transient drops; page reload uses the reconnection token stored in `sessionStorage`. On rejoin the server re-sends `hello` + `private`; Colyseus sends a full state baseline.
- Grace expiry or consented leave during a match → forfeit (opponent wins). No bot takeover.
- Lobby (phase `waiting`, even after both joined): leaving frees the seat, discards the un-started match and unlocks the room (tested).
- Acks for commands processed while a seat is disconnected are kept (last 32 per seat) and replayed on reconnect.
- Clients send `seenTick`; the server rejects a command as `stale` if it was issued against a view more than 40 ticks (2 s) old — this stops input queued by the transport during an outage from landing late. The client also refuses input unless connected.

## Tests (automated, local)
`apps/server/test/multiplayer.test.ts` (real server + real SDK clients): join/ready/start; deployment visible to both and private update only for owner; forged card, wrong half, NaN, out-of-bounds, on-structure, extra `slot` field, malformed, oversized, wrong type → rejected with unchanged state; duplicate id → one spawn; insufficient Supply; opponent receives no unrevealed card ids or private state (schema + all messages); unconsented drop → opponent continues → token reconnect restores slot/hand with fresh baseline; grace expiry forfeit; complete match to identical result id on both; protocol mismatch and client-supplied server options rejected; full room; bot match; 200 ms simulated RTT (ack ≈ 264 ms, opponent visible ≈ 305 ms in the recorded run).
`tests/e2e/multiplayer.spec.ts` (two independent Playwright contexts): UI create/join by code, ready, real pointer drag-deploy, entity on both clients, page reload mid-match restores seat 0 with the match still running; UI bot match.

Token reuse while the seat is connected is a **takeover**: Colyseus closes the superseded socket (code 4002) and only the new session controls the seat (tested). 100 ms and 200 ms RTT cases are tested.

Hosted check (2026-12-02): two SDK clients from a cloud container against `wss://warline-server.onrender.com` (Render free, Frankfurt): create/join/ready/start OK, deploy ack 133 ms, visible on opponent 163 ms.

Not yet exercised: two physical phones on the hosted build, separate physical devices over LAN, version mismatch through the UI, rematch (TECH-2), deployed `wss://`.

## Known limitations
No production auth/anti-cheat; guest sessions only. Security claims are limited to server authority + input validation.
