# Battle Art Direction v0.1 — implementation handoff

2026-12-03 | Review candidate, additive to GDD v0.7 and UI Art Kit v0.3. Product name TBD.

Read `BATTLE_ART_DIRECTION.md`, `AIRCRAFT_REFERENCE_QA.md`, then `data/battle-art-targets.json`. Review the existing repository's `STATUS.md`, `docs/ART_DIRECTION.md`, authoritative arena/content definitions and `main-ref/visual/V01_MOBILE_GAMEPLAY_TARGET.png` before editing. The original V01 image is not in the supplied UI ZIP or this addendum; keep it authoritative if approved. The new references are generated review candidates and a derived crop/scale check, not engine captures or production textures. The GDD and real authoritative state govern all gameplay.

## Assignment
1. Begin Claude's Step 1: baseline screenshots/profiling; adopt the existing HUD SVG/CSS; improve lighting, feedback and audio; no simulation/rules changes.
2. Implement the thin GLB import pipeline and a single Strv 121, one outpost (three visual states), and one bridge/terrain slice at existing camera/scale. Preserve existing greybox fallback. Produce mobile-size engine captures and measured comparisons.
3. Stop bulk asset production until the owner approves the playable pilot. Then expand the same pipeline to the existing MVP roster. Do not invent new units/cards or implicitly approve historical skins.
4. Immediately flag Draken and Viggen art/model candidates as unverified. Correct geometry from authentic photo references in `AIRCRAFT_REFERENCE_QA.md`; do not use AI-redrawn aircraft photographs as historical evidence. A verified photo may be used for a portrait only after its rights, exact variant and intended edition are checked. Do not ship a different variant as the J 35B or AJ 37.

## Files
- `BATTLE_ART_DIRECTION.md`: design, asset pipeline, target budgets, motion, QA and implementation priorities.
- `AIRCRAFT_REFERENCE_QA.md`: authentic photo sources, rights notes and corrective model/portrait tasks.
- `data/battle-art-targets.json`: proposed art-only values, not gameplay data.
- `references/B01_ARENA_COMPOSITION_CANDIDATE.png`: new generated layout/material study; not a replacement for V01.
- `references/B02_GROUND_SLICE_CROP.png`: detail crop of B01, same view, not an independent render or gameplay zoom.
- `references/B01_PHONE_SCALE_CHECK.png`: B01 fit to an illustrative 390 x 625 arena viewport, not a game screenshot.

No existing repository or source package files were modified. No runtime meshes, texture atlases, licensed photographic bytes, actual engine screenshots, or mobile tests are included. A separate generated landscape battle illustration was rejected and excluded: incorrect orientation, bridge count, hand size, invented stats, exaggerated effects, unverified aircraft and too much rendering complexity.
