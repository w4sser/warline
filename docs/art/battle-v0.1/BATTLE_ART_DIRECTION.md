# Battle Art Direction v0.1

**Status:** proposed implementation art brief, pending owner review. **Precedence:** GDD v0.7, authoritative repo rules and approved V01; UI Art Kit v0.3 and CARD_TEMPLATE_SPEC v1.0 govern HUD/card treatment. No change to rules, naming or technical stack.

## 1. North star: Stylized Military Miniatures

A premium, playable military model diorama. Clash Royale in rendering complexity, tactical clarity and input response; Wargame in military identity. The physical tactility of collector models, not photorealism, cartoon proportions, glossy toy plastic or cinematic battle paintings. The collector menus may be more detailed than gameplay. Keep broad forms, controlled bevels, matte painted steel, clean material separation, soft shadows and restrained weathering. Use real equipment silhouettes, not generic substitutes. The strongest visual signal is always a relevant unit, target, deployment zone or impact.

## 2. Camera, composition and scale

- Preserve the repository's fixed orthographic camera, no pan/zoom/horizon/shake. GDD starting pitch 70–80 degrees down from horizontal; proposed reference 75 degrees, zero yaw relative to arena axes. Verify existing actual transform before changes. No screen-shake; replace Claude's suggested shake with local impact animation and audio.
- Portrait mobile; full playable space visible. Friendly bottom, enemy top; transform view by player slot without changing canonical coordinates. Exactly two ground crossings, mirrored left/right, one HQ and two outposts per side, neutral river in center. Decorations stay out of playable routes. No invented cover, control points, bridges or resource rules.
- At 390 CSS px wide: tank incl. barrel 32–45 px, light vehicle 24–32 px, infantry groups 24–36 px across, aircraft 40–58 px across (GDD starting targets). Scale based on actual screen-size rendering and preserve collision/targeting bounds. Do not scale one cosmetic edition differently for competitive advantage.
- Arena allocation approximately 72–76% of screen height, top HUD 7–9%, hand/Supply 16–20%, adjusted for safe area. Entire map remains visible at 360x640, 390x844, 430x932. Desktop shows margins, not extra arena information.
- V01 remains the primary composition reference. B01 is a supplemental generated candidate: correct two-bridge and objective-count structure, useful light/material hierarchy, but terrain/tree detail and structures require simplification. B02 is a crop for ground-slice review; B01_PHONE_SCALE_CHECK shows the candidate reduced to illustrative phone size. None validates geometry, performance or exact camera settings.

## 3. Palette and lighting

Use GDD palette (sRGB authoring values) as initial targets; tune actual rendered colors on phone. Broad sage/olive fields, lighter edges, clear warm neutral routes, blue-green water, cool-neutral concrete. Lower background contrast around units. Directional warm daylight with gentle cool ambient/hemisphere fill and short-to-moderate shadows. No night lighting, cinematic shafts, volumetric fog, HDR reflection dependence, SSR, bloom blanket or heavy post-processing. Baked vertex AO where helpful; cheap contact-shadow quads or a tightly budgeted dynamic shadow pass for moving objects. Keep foliage shadow treatment and team colors consistent across both halves. Material response matte; glass alone may carry controlled highlights. Proposed extra colors in JSON are implementation starts, not locked historical paint or approval of new palette. Use blue diamonds for friendly and warm red/orange triangles for opponents per UI Art Kit; shape contrast independent of hue. Never paint vehicle body faction colors or overload rarity/ownership/team channels.

## 4. Terrain and architecture style sheet

| Element | Build | Reject |
|---|---|---|
| Grass | Broad planar/low-relief mesh, low-frequency color variation, a few broad patches, baked AO at edges | Individual blades, high-frequency photo-noise, terrain that conceals units |
| Dirt lanes | Continuous wide paths with subtle shoulders, broad wear variation, clear silhouette | Fine tire tracks everywhere, fake cover, changed lane widths |
| River | One muted teal strip, stable bank outline, simple looping UV motion or two low-cost scrolling layers, edge highlight | Refraction/reflection passes, whitewater clutter, hidden crossings |
| Bridges | Two identical footprint meshes, simple deck panels and low parapets, clear approaches | Third bridge, tall occluding rails, altered path/collision geometry |
| Conifers | Clustered geometric crowns, a few silhouette variants, instanced, edge-only | Dense photoreal branches, individual leaf alpha stacks |
| Granite | A few chunky faceted forms with muted material variations, instanced | Dense rock fields, microtexture, obstruction of playable routes |
| HQ | Distinct large, low concrete command bunker with a restrained roof feature; strong footprint, clean silhouette | Medieval towers, excessive antennas, glowing factions, decorative fortifications implying gameplay |
| Outpost | Smaller low octagonal/rectilinear concrete base, simple separate top weapon/turret, small team stripe/marker | Oversized building, novel real-world functionality, same silhouette as HQ |
| Bunker card | Distinct low fortified structure, not an outpost reskin | Confusing an ordinary deployed card with permanent objective |

Architecture is fictional game-world military infrastructure, not an authentic recreation of a real installation. Keep team indicators and health bars as a separate presentation layer. Intact/damaged/destroyed states share the authoritative position and footprint. Swap or blend presentation only; use actual authoritative destruction/health state, do not implement new intermediate gameplay states. Damaged: darken limited material and add subtle chip/short smoke effect. Destroyed: low, recognizable rubble silhouette, no large occluding plume. Wrecks visual only, expire/pool; do not obstruct paths unless existing rules explicitly say so.

## 5. Unit style sheet and proposed per-asset runtime budgets

All estimates are profiling hypotheses, not quality gates already passed. Keep the existing GDD scene budget as a starting hypothesis: ~300k visible triangles, ~100 draw calls, initial DPR cap 1.5, 60 FPS target and stable 30 FPS lower tier. Actual crowded-match frame time decides. No high-poly source imported into live battle. One opaque material/atlas per unit where possible, second only when required. Reuse shared palettes and decals. Static props merge or instance; dynamic turrets, barrels and rotors can use separate transform nodes. Prefer opaque shaders. Limit transparency and particles. Texture dimensions refer to maximum typical runtime base-color atlas, not a requirement to use one unique atlas per unit.

| Asset | Silhouette / construction | Triangles | Atlas |
|---|---|---:|---|
| Strv 121 | Verified Leopard 2A4/Strv 121 silhouette; broad rectangular hull, correct turret shape, clean track volumes, separate turret/barrel pivots; confirm photo reference before lock | 1,500–3,000 | 512² |
| Strf 9040 | Verified variant, distinct IFV hull/turret and track silhouette | 1,200–2,500 | 512² |
| Willys Jeep | Open vehicle, clear cabin/wheels; verify selected variant | 800–1,500 | 256–512² |
| Gepard | Distinct paired-barrel/radar visual silhouette; verified variant | 1,500–3,000 | 512² |
| Rifle/AT infantry | Readable low-poly human groups, coherent simplified uniform, distinguish roles via silhouette and existing role marker; no invented markings | 400–800 per person | Shared 512² |
| Mi-24 Hind | Verified fuselage/rotor/tail silhouette; rotor disc presentation only | 1,500–2,500 | 512² |
| AJ 37 Viggen | Verified canard/delta silhouette, single-seat AJ variant; no invented stores or livery | 1,000–2,000 | 512² |
| J 35B Draken | Verified double-delta planform, correct fuselage, canopy/intakes; no canards; see aircraft QA | 1,000–2,000 | 512² |
| Bunker / outpost | Distinct broad shapes, component nodes where applicable | 1,000–2,000 | Shared atlas |
| HQ | Clear broad geometry, restrained rooftop details | 2,000–3,500 | Shared atlas |
| Tree | 2–3 simple cluster variants | 60–180 | Shared atlas |
| Rock | 2–3 faceted variants | 20–80 | Shared atlas |

Vehicle Mines and Covering Fire are utility cards and can use existing abstract game graphics rather than additional complex unit models. GDD v0.7 has 12 MVP cards; reconcile Claude's report of 13 units with the actual repo before enumerating assets. Barrage is not part of the written 12-card MVP list; only polish it if already legitimately implemented and in scope. Never change card costs or effects in the art pass.

## 6. Model production workflow

1. Lock a specific real-world variant using authenticated photographic sources, several angles including top and side for silhouette. Archive source URL, photographer/collection, date, usage rights, variant, individual markings and verification scope. Do not invent missing markings. Historical editions are separate, cosmetic-only data.
2. For hard-surface hero vehicles, prefer controlled Blender modeling/retopology using photo reference; compare AI-generated candidate only if it preserves proportions. Local TRELLIS 2 can accelerate candidate meshes (particularly environmental rocks, vegetation, props). Use no AI generation as proof of authenticity, and do not import raw high-poly output directly. Artist review for issues difficult to automate. No new external runtime services.
3. Normalize orientation, pivot, scale, unit bounds to existing renderer contract. Proposed convention if absent: Blender authoring Z-up, glTF runtime Y-up, +Z forward; validate against repo before committing and document conversion. Freeze transform conventions and test both team view orientations. Separate turret/yaw and barrel/recoil transforms; rotor pivots, wheels/tracks where relevant. Authoring sources outside client bundle. Export GLB, inspect for correct normals/materials/UVs, scale, unwanted nodes, skin weights and actual triangle/material counts. Preserve neutral greybox fallback when an asset fails to load.
4. Deliver one manifest per asset: canonical existing content ID, source/edition ID, asset path, authoring tool/version, license/provenance, triangle count, draw calls, texture dimensions, bytes, bounds/pivots, animation clips/nodes, status and QA evidence. Do not include product working name in new stable IDs. Do not introduce a parallel gameplay registry.
5. Same canonical geometry supports a separate optional inspection LOD and collectible portrait render. Never change collision, team readability or combat stats from a skin. Before inspection LOD is ready, real photo portraits may be a temporary candidate only if variant/license are correct; crop/pad/grade original photograph without replacing the aircraft geometry. Preserve attribution. Keep source photos separate from model output.

### Pilot deliverables

One Strv 121 gameplay GLB with distinct turret/barrel nodes and verified visual proportions; one outpost with intact/damaged/destroyed presentation; one bridge/bank/terrain section with a small tree/rock set; ground contact shadow and restrained material/lighting system; a real playable screenshot at 390 CSS px and short gameplay recording; fallback asset path and manifest; compare with baseline and B01/B02/V01. No whole roster in parallel until owner approves pilot. Expand to the representative multi-role playable V01 slice before marking TECH-6 complete, including infantry, light vehicle, AA, helicopter and aircraft at normal zoom.

## 7. Motion, VFX and audio

Presentation only; simulation events/timestamps and valid targeting remain authoritative. No visual effect can grant information, block targeting, imply extra damage, or affect timing.

| Event | Visual target |
|---|---|
| Legal deploy | Clear placement ghost based on actual legality; short scale/ease settle after acceptance (suggest 100–180 ms) and small dust puff, no giant vertical drop |
| Move | Smoothed authoritative movement, stable hull and turret presentation; subtle track/wheel motion, infantry walk cycles, no bobbing toy scale |
| Fire | Compact muzzle flash (~60–100 ms), short local recoil (suggest 80–150 ms), a few readable presentation-only trails |
| Hit | Local flash (~80–120 ms), brief small impact/smoke; health updates from state, no full-camera shake |
| Large impact | Compact stylized expanding effect, small debris if budget permits, brief ground mark; no full-screen obscuration |
| Destruction | Low silhouette wreck/rubble, short smoke/dust, pooled timed cleanup; no gore; visual-only wrecks |
| Helicopter | Stable silhouette, simple rotor disc/rotation and separate ground shadow |
| Jets | Existing telegraph -> readable short sortie -> result/cancel -> exit; never invent strike path, duration or combat logic; small visual trails, authentic silhouettes, no giant jet |
| Utility | Clearly telegraph existing rule-defined effect bounds and end, no new gameplay |

Use event-keyed audio with voice/engine/impact identities and limits on concurrent sounds. Distinct unit voice language per GDD; meaningful cues visible without audio. No real-world procedural communications or extra tactical information. Use lightweight original/licensed sounds, maintain usage-rights inventory, mute/settings and reduced-motion behavior. Suggested presentation durations are not gameplay values. Implement motion on renderer interpolation/events, not React frame loops.

## 8. HUD integration

Adopt the existing `UI_ART_KIT_v0.3` CSS/SVG and `CARD_TEMPLATE_SPEC_v1.0` hand variant. Graphite panels, off-white readable timer, objective icons, compact health bars, ten teal Supply segments and numeric value, four equal cards plus smaller noninteractive NEXT preview. No rank/rarity bonuses or live card levels. Bind to authoritative match adapter, not mock state. Correct available/selected/pending/rejected/reconnect/overtime/results behavior, safe areas and touch input. Keep all actual state transitions and fairness untouched. No copied Clash Royale screenshots, no generated flattened UI. Minimum 44 CSS px for actual controls as appropriate; avoid occluding the full arena. UI art candidate card portraits are provisional until verified; truthful neutral fallback for missing aircraft images.

## 9. Implementation milestones / acceptance

**Step 1 — begin:** capture baseline existing game at 360x640, 390x844, 430x932; record current frame time/triangles/draw calls and test suite. Adopt HUD, adjust warm key/cool fill, contrast and unit grounding; add sparse VFX, deploy and hit response, readable timer/objective health. Verify no camera shake, path/collision/state change or new game rules. Run existing automated tests and real two-client match path if available; state evidence and limitations.

**Step 2 — one pilot:** import one historically validated Strv 121 gameplay model + one outpost and representative bridge/terrain strip; validate actual screen scale, repeated instancing/materials, transform conventions and worst-case representative load. Include clear before/after real engine captures and playable scene, not B01 as proof. Owner reviews and approves or requests iteration. Resolve V01 comparison from repo; if missing, flag and keep written GDD authoritative. Do not label art style as locked merely because this document exists.

**Step 3 — expand:** after pilot approval, complete representative V01 multi-role scene and existing MVP assets. Benchmark crowded match including FX, audio, mobile browser/WebView if available; use real p50/p95 frame times, draw calls, triangles, asset transfer and memory behavior across rematches. Report devices actually tested, separate automated/browser pass from real device and human-playtest gates. Verify silhouettes at gameplay size; review Draken/Viggen with real photos and canonical geometry. Then proceed with further roster only per GDD gates.

**Review checklist**: two bridges and all six objectives; entire playable area visible; no decorative cover confusion; distinct authentic unit identities at 390 px; team and health readable independent of livery; matte materials; UI hand four + next; Supply ten; all numbers authoritative; short non-obscuring FX; no screen shake; audio optional; no model/edition stats changes; tested loading fallback; verified asset provenance; no raw AI model or unverified photo shipped as final. Record actual evidence and owner sign-off in STATUS/QA/DECISIONS. Original GDD and tech stack remain unchanged.
