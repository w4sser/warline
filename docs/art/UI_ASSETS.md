# Menu UI assets — inventory, provenance and production queue

Source: *Game UI & Art Handoff v1.0* (2026-12-03). Reviewed reference images are preserved (not shipped) in `main-ref/visual/ui/` (UI-01, UI-02, UI-03, CA-01). No reference screenshot, mockup or Clash Royale research image is used at runtime.

## Imported runtime assets
| Asset | Location | Provenance | Status |
|---|---|---|---|
| Nav icons (5), utility icons (12), role glyphs (15), emblem, rarity marks/frames, meta + HUD glyphs | `apps/client/public/ui/**.svg` | UI Art Kit v0.3/v0.2, original vectors, name-independent | Candidate, pending owner review. Rarity frames imported but **unused** (no editions exist). |
| Card portraits ×8 (strv121, strf9040, rifle, bunker, gepard, hind, draken, jeep) — 256 + 512 px WebP | `apps/client/public/cards/portraits/<cardId>/` + `manifest.json` | Handoff `portraits/candidates` (generated) | **Temporary, unverified generated candidates.** Not model renders, not historically verified. 4 of them come from a 627 px atlas crop. |
| Battle-home hero | reuses `strv121/base-512.webp` | same as above | Temporary. A dedicated hero render (`ui.hero.battle`, 9:16) was not delivered. Slightly soft on 3× phones. |
| Foundation CSS | `apps/client/src/ui/kit/foundation.css` | adapted from `ui-foundation.css` v0.3 + brief tokens | Implemented. |
| Card component | `apps/client/src/ui/card/` | card template v1.0 geometry (3:4, chamfer, aperture, badge, nameplate) | Implemented; premium metal finish not yet (neutral base frame). |

## Missing art (shown with the neutral role-silhouette fallback + live name)
| Card | Needed |
|---|---|
| Anti-armor Section (France / modern) | base portrait |
| Vehicle Mines | utility vignette |
| AJ 37 Viggen | base portrait |
| Covering Fire | boost vignette |
| Artillery Barrage | effect vignette (13th card, added by owner after the handoff roster) |

## Still to produce / decide
1. Canonical model renders for all 13 card portraits (same camera/light family) — replace the generated candidates.
2. `ui.hero.battle` clean 9:16 hero (no text/UI), ≤300 KB at 720 px.
3. Premium frame finish SVGs (neutral + 5 tiers, same viewBox, transparent aperture) — only needed once editions exist.
4. Final display/condensed font licence (currently system stack with Bahnschrift/DIN/Roboto Condensed fallbacks).
5. Final name + wordmark (WARLINE is live text only; the emblem is a candidate).
6. Commander avatar (currently the initial letter).
