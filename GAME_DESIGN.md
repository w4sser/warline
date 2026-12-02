# GAME_DESIGN.md

The authoritative game design is the owner's brief, stored verbatim at `docs/WARLINE_GAME_DESIGN_v0.7.md` (v0.7, 2026-12-02). Original source deck: `main-ref/source/Wargame_Royale.pptx` (historical design candidates only).

Agreed rules implemented so far (all numeric values are hypotheses, see `packages/content/src/balance.ts`):
- Two lanes / two bridges, two Outposts + one HQ per side, point-symmetric arena (`packages/content/src/arena.ts`).
- 8-card deck, 4 in hand, next card preview, seeded deck order recorded in the replay.
- Supply cap 10, start 5, +1 per 2.8 s (56 ticks), +1 per 1.4 s in the last minute and overtime.
- 3:00 regulation → 1:00 overtime if Outposts tied → tiebreak on % structure damage → draw.
- Fixed-wing sortie lifecycle skeleton: committed → public warning (2.0 s) → pass → exit → cleanup. Attack/interception resolution arrives in TECH-4.

Deviations: none from the written rules. Changes require an entry in `docs/DECISIONS.md`.
