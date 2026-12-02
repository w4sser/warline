# DECISIONS (dated)

| Date | Decision | Rationale | Supersedes |
| --- | --- | --- | --- |
| 2026-12-02 | Stack per brief v0.7 adopted unchanged (TS strict, Three.js WebGLRenderer, Vite, React/CSS, Node + Colyseus, Vitest, Playwright, Capacitor) | Owner-locked | Earlier custom-WebGL / single-player-first instructions |
| 2026-12-02 | Node 24 LTS as project runtime | Capacitor CLI 9 refuses Node < 24; all tests pass on 24 | — |
| 2026-12-02 | npm workspaces (no existing repo) | Brief default | — |
| 2026-12-02 | TypeScript 5.9.3 instead of 6.x/7.x | Most conservative version for Vite/Vitest/esbuild tooling; revisit later | — |
| 2026-12-02 | Vitest 5.1.2 | 4.1.x install fails with npm 10 peer resolution bug | — |
| 2026-12-02 | Colyseus schema via `schema()` builders, not decorators | No `experimentalDecorators` needed; same wire format | — |
| 2026-12-02 | Private state via targeted per-client messages (not StateView) | Simple, auditable, tested at the opponent's client; StateView can replace it later without changing the protocol types | — |
| 2026-12-02 | Commands applied at the start of the next tick in arrival order | Stable authoritative order; atomic commit; replayable | — |
| 2026-12-02 | Server-only `RoomHooks` for seed/timings/grace in tests | Client create options reach `onCreate`; must not be trusted | — |
| 2026-12-02 | Camera pitch 70° (lower bound of the brief's 70–80° range) | Most depth readability allowed by the written rule; supplied V01 candidate is lower (~50–55°) → owner decision pending | — |
| 2026-12-02 | Own team blue / enemy red relative to the viewer, plus up/down chevron shape cue | Brief: colour-independent team cues; ownership overlay separate from vehicle paint | — |
| 2026-12-02 | No national insignia on structures; neutral team panels | Brief: avoid political symbols/extremist insignia; supplied candidate shows a Soviet emblem on the enemy HQ → not adopted | — |
| 2026-12-02 | Procedural merged-geometry greybox models (1 draw call each) until authored glTF in TECH-6 | Fast iteration; same model family used for card portraits | — |
