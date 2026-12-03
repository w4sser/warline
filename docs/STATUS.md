
## 2026-12-03 — Gameplay visual polish, step 1 (code only)
- Lighting: NeutralToneMapping, warm sun + sky hemisphere, real shadow maps (2048 desktop / 1024 touch). Units, towers, trees and rocks cast shadows; blob shadows only for air.
- Arena: textured grass, scrolling water, lane-edge decals, denser forest edge, rocks on river banks.
- Towers: new HQ (bastions, radar, emblem, sandbags) and outpost (pillbox turret, team trim) built from primitives.
- Effects (`game/fx.ts`, pooled): muzzle flashes, impact dust, fireball + smoke explosions, debris, scorch marks; vehicle dust trails; damaged vehicles smoke; wrecks smoulder and sink; hit flash, recoil, deploy drop-in.
- HUD v2: kit-styled timer, hand cards use the shared GameCard, teal supply bar.
- Adaptive quality: >28 ms avg frame for 3 s → smaller/basic shadows → no shadows. `?hq` locks full quality.
- Caveat: software rendering in CI dropped from ~13 to ~6 fps; real-device fps not yet measured (`?bench=v01&perf`).
- Still primitive placeholder models — step 2 (style slice + GLB pipeline) needs an art direction and a model-maker decision.
