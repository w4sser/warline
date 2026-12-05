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
| 2026-12-02 | Command ids unique per match (not a sliding window) | Critic #5: window allowed re-charge after 256 rejections | 256-entry window |
| 2026-12-02 | `seenTick` staleness window 40 ticks (2 s), hypothesis | Critic #3: SDK flushes queued sends after reconnect | — |
| 2026-12-02 | Room lingers 60 s after result, then disconnects/disposes | Critic #6; keeps result screen, frees resources | — |
| 2026-12-02 | `/metrics` opt-in and anonymous | Critic #1: room ids are private join codes | public /metrics |
| 2026-12-02 | Match-LOD unit scale (vehicles ×0.68, jets ×0.66, infantry ×0.82) | Critic V: units were ≈2× V01 pixel targets | — |
| 2026-12-02 | Combat = authored per-weapon damage tables by target class; instant-hit resolution; nearest target, units before structures, id tie-break; 1.15× range hysteresis | Brief: explicit masks, no stat cliffs, stable targeting | — |
| 2026-12-02 | Ground units only chase targets on their side of the river (or on a bridge) | Prevents river pathing exploits; lanes stay readable | — |
| 2026-12-02 | Forward deploy area = enemy half of the lane whose Outpost fell, up to the Outpost line | Brief: destroying an Outpost opens a defined forward area | — |
| 2026-12-02 | Rematch requires all humans; new server seed; same room | Simple, no matchmaking needed | — |
| 2026-12-02 | Forward deploy limited to mobile ground cards | Critic C1 follow-up; emplacements/mines/helicopters forward would bypass lane pressure | — |
| 2026-12-02 | Order-independent simulation: snapshot decisions, simultaneous separation, 2^-20 m sign-symmetric quantization | Critic I2: mirror fairness depended on command arrival order | sequential updates |
| 2026-12-02 | Role-based targeting derived from each weapon's damage table (structures last, in-range first) | Brief: role priority; critic I4 | nearest-only |
| 2026-12-02 | Balance evaluated by net trade in Supply-equivalents incl. objective value (Outpost ≈ 8, HQ ≈ 12) over a fixed engagement window, across early/on-time/crossed/late timings | Brief: compare cost + outcome + objective damage + tempo; timing mix for the 70–85 % target | survival-only criteria |
| 2026-12-02 | ~~IFV (Strf 9040) is an armored target class~~ — reverted same day (critic round 3: broke M02, effect overstated) | — | — |
| 2026-12-02 | Covering Fire boosts units inside the area at any time during its 3 s, until expiry | Brief: "for an initial 3 seconds"; previous version had no measurable effect | inside-only |
| 2026-12-02 | Bot = threat assessment + best counter by authored damage/Supply + planned pushes + cycling; difficulty = reaction delay | Brief: credible pressure and counterplay without cheating | random bot |
| 2026-12-02 | Scenario methodology v2 (time-based delays, illegal excluded, baseline + trade metrics) | Critic round 3 | v1 |
| 2026-12-02 | Emplacements keep 1.8 m extra clearance from structures | Units wedged between bunker and Outpost | — |
| 2026-12-02 | **Owner decision:** Covering Fire protects units. One card, placement decides the mode: own half = defensive shield (own ground units in the area take −50 % damage), enemy half = offensive suppression (enemy ground units in the area deal −50 % damage); 4 s, radius 2.4, no stacking, no speed boost | Owner: "covering fire ska skydda mina units"; "kanske offensiv och defensiv". Supersedes the brief's prototype rule ("no damage/invulnerability… movement boost +20 %"). Could be split into two cards later | Speed-boost Covering Fire |
| 2026-12-02 | Sorties: straight authored route from owner baseline, progress-based; Viggen one area release (radius 2.0, by class: inf 300 / light 260 / armor 200 / structure 300, never HQ); Draken holds 1.5 s over its point, one interception within 3 m (vs helicopter 900 dmg); sortie hp 160 | Brief TECH-4: telegraphed, one attack, cancellation, no infinite fighter chains | free-flight / patrol |
| 2026-12-02 | Exact-tick ties: interception resolves before release; a strike whose queued AA damage would kill it this tick releases nothing | Brief: "interception wins exact-tick ties" | release first |
| 2026-12-02 | Only units (Gepard) may target sorties; structures never | Brief: defensive structures don't engage jets | structures engage |
| 2026-12-02 | **Owner decision:** placement snaps to the nearest legal point within 2.6 m (structure clearance, deploy band, river, bounds); wrong half still rejects. Shared `resolvePlacement` used by server and client preview; mirror-fair offsets | Owner: drops near own towers failed | reject |
| 2026-12-02 | **Owner decision:** Viggen may target any point (both halves); still never damages an HQ | Owner request | enemy half only |
| 2026-12-02 | **Owner decision:** Artillery Barrage card (3): 1.5 s public warning, 3 impacts 0.5 s apart, radius 2.2, inf 140 / light 90 / armor 40 / Outpost 60, never HQ, not interceptable. Replaces Strf 9040 in Combined Arms and Jeep in Counter Tempo. M109 unit to follow later | Owner: "artilleri barrage"; brief lists artillery (M109) | — |
| 2026-12-02 | **Owner decision:** fewer draws — Outpost 1400 / HQ 2600 HP (was 2500/4000), tower damage −20 %, tower range Outpost 4.2 / HQ 5.0 (was 5.0/6.0), Supply every 2.3 s (was 2.8; fast 1.15 s). Overtime = sudden death: first player to deal more NEW structure damage (end of tick) wins; overtime Outpost destruction still wins; final tiebreak unchanged | Owner: two human draws, fights rarely reach towers. Supersedes brief's overtime rule | brief rule |
| 2026-12-02 | Mines 750 dmg (was 550), bunker +25 % vs infantry/light; emplacements may not plug a bridgehead | Weaker towers made mines/bunker relatively weaker; lab found a tank wedged between a bridgehead bunker and the river | — |
| 2026-12-02 | **Owner decision:** double Supply in sudden-death overtime (12 ticks, twice the last-minute rate); final tiebreak = weakest surviving structure (lower HP fraction loses), untouched both sides = draw. Declined for now: building-targeting win condition, spell chip on towers | Owner: still mostly draws; measured 62–65 % of unit shots go across the river, 3–4 % hit structures | damage-sum tiebreak |
| 2026-12-02 | **Owner request:** 5-char room codes (A–Z/2–9 without 0/O/1/I/L), case-insensitive join | Codes too long to share | 9-char Colyseus ids |
| 2026-12-02 | **Owner request:** deck choice in menu: two presets or a custom 8-of-13 deck saved on the device; server validates | Tactical choice of deck | presets only |
| 2026-12-02 | **Owner decision:** unit-vs-unit damage ×2.5 (structures unchanged) — duels now last seconds, not a minute | Playtest: infantry fought ~1 min on a bridge | — |
| 2026-12-02 | **Owner decision:** Strv 121 is a win-condition unit (CR "targets buildings"): engages only towers/emplacements | Lab: 3 % of shots hit towers; now 15 % | anchor that fights everything |
| 2026-12-02 | **Owner decision:** Viggen (structure 400) and Barrage (150/impact) chip all towers incl. HQ at 35 % | CR crown-tower damage; supersedes "never HQ" | — |
| 2026-12-02 | **Owner request:** Draken never dead weight: with no enemy air (or at window end) it strafes the marked ground (r 1.8; inf 150 / light 200 / armor 60) | Draken in deck vs an opponent without air did nothing | miss |
| 2026-12-02 | **Owner request:** destroyed towers disappear CR-style (debris pile + scorch, no bar) | Ruined tower still looked intact | squashed mesh |
| 2026-12-02 | Card frames v2 (category metal frame, gem cost, sheen) + illustrated-art pipeline (`public/cards/<id>.webp`, brief in docs/art/CARD_ART_BRIEF.md for ChatGPT) | Owner: epic cards now | — |
| 2026-12-02 | Bot mirror bug fixed (defender side pick used world frame when a unit was exactly on the lane line) — the lab seat bias | seat-check 400: 193–207 / 184–209 (noise) | — |
| 2026-12-03 | **Owner go:** FTUE bot ramp — Easy (slow, answers ~35 % of pushes, no air reads), Normal, Hard; menu default Auto = Easy until 2 bot wins, Normal until 5, then Hard | CR-style easy first matches. Measured: a Normal bot takes 1.43 Outposts/match vs Easy (0.70 vs Normal) | fixed bot |
| 2026-12-03 | **Owner go:** CR-style red no-deploy overlay on the enemy half while dragging ground cards; opened lanes show clear up to the fallen tower; toast when a lane opens | Forward deploy existed but wasn't visible | white zones only |
| 2026-12-03 | **Owner go:** Collection = card wiki (codex with sourced history/facts, in-battle tip, strong/weak, pairs-with). Local profile: starter 8 cards, unlock track by points (win 2 / loss-draw 1): Strf 9040 2, Barrage 4, Hind 6, Viggen 9, Draken 12. Playtest "unlock all" toggle. Server-side accounts later (unlocks are client-side and not anti-cheat) | Meta loop + learning synergies | — |
| 2026-12-03 | **Handoff v1.0 adopted for menus:** five-tab shell (Shop / Decks / Battle / Collection / Operations, Battle default), kit SVG/CSS, one 3:4 `GameCard` component. Shop and Operations are honest "Not available in this build" pages. Collection keeps the existing codex (it is a real, shipped feature) inside the shell | Owner-approved visual direction; brief §2 | — |
| 2026-12-03 | Deck store v2 (`warline.decks.v2`, versioned, sanitised, migrates v1 keys): four editable decks — Starter, Combined Arms, Counter & Tempo, My Deck — each resettable to its template; one replacement transaction for slot-first and library-first flows; autosave with failure/retry, no Save button | Brief §5 (proposed defaults) | permanent Save button |
| 2026-12-03 | Coverage warnings derived from authored balance data: anti-air = unit weapon with air damage or an interception sortie; anti-armor = weapon ≥150 vs armor or vehicle mines. Educational, never blocks | Brief: no inference from names | — |
| 2026-12-03 | Card rarity frames NOT rendered: rarity derives from editions and none exist; all cards use the neutral base frame | Card template §3 | — |
| 2026-12-03 | Missing portraits use the neutral role silhouette + live name, not the procedural model sprite, in menus. The battle HUD is unchanged | Card template §4 fallbacks; HUD out of scope | — |
| 2026-12-03 | **Fix:** codex entries corrected to the content/GDD identities — Rifle Section = United Kingdom / WWI (SMLE), Anti-armor Section = France / modern (weapon not yet defined), Artillery Barrage = generic effect. The previous Ak 5 / Carl-Gustaf / FH77 entries were my error | Handoff: no invented history | — |
| 2026-12-03 | **Open conflict (owner to decide):** the handoff says all MVP cards are freely available for experimentation; the repo has the owner-approved local unlock track (2026-12-03 morning). Kept as is, shown honestly (locked chip with points, reason on Battle home, playtest unlock in Settings) | Preserve existing functionality; flag, don't silently remove | remove unlocks |
| 2026-12-03 | **Data difference vs handoff tables:** content has 13 cards (Artillery Barrage added by owner) and changed presets — Combined Arms has Barrage instead of Strf 9040, Counter & Tempo has Barrage instead of Willys Jeep; bal-0.7.0 costs match the brief table for the 12 GDD cards. UI reads content, never the brief table | Runtime binds to versioned content | — |

## 2026-12-03 — Gameplay polish step 1
- Owner asked for step 1 (code-only polish) before art direction/models. Done without new assets; no gameplay/sim changes.
- Shadows on by default with automatic downgrade; `?hq` forces full quality.
- E2E test hook regulation raised 400 → 700 ticks so the two-client test can deploy under slow software rendering (test-only).

## 2026-12-03 — Battle Art Direction v0.1 received
- Stored in `docs/art/battle-v0.1/` (review candidate; GDD and V01 remain authoritative).
- Step 1 aligned: deploy settle shortened 320 → 160 ms with a small drop (AD: 100–180 ms, no big drop); recoil 160 → 130 ms. Palette already matched the AD sRGB targets. No screen shake exists.
- Step 2 started: thin GLB pipeline with greybox fallback (`docs/art/GLB_PIPELINE.md`). Owner: Strv 121 being modelled externally (Tellis); Claude to clean up in Blender afterwards.
- Flags: B01/B02 tank is not a Strv 121/Leopard 2A4 silhouette — layout/material reference only. Draken/Viggen in-game meshes and portraits remain unverified until checked against the photo sources in AIRCRAFT_REFERENCE_QA.md. The repo has 13 cards (Barrage added by owner decision 2026-12) vs GDD's 12.

## 2026-12-04 — Strv 121 pilot model
- Owner delivered an AI-generated Strv 121 (374k tris, 2×2048² textures, 21.5 MB). Cleaned in Blender (owner's PC): voxel remesh 6 mm → decimate to 4.5k tris → albedo baked to 512² JPEG → 0.5 MB GLB. Source + .blend kept in owner's Documents/warline-art.
- Shipped as pilot via the manifest; greybox remains the fallback (`?greybox`).
- Known issues: single mesh (no turret/barrel split, barrel slightly yawed in source), dark and busy camo reads poorly at phone scale, barrel thin from above. Needs an art call before more units follow the same route.
- 2026-12-04 v2: split into hull > turret > barrel (turret pivot at ring), AI barrel replaced by a straight, ~20% thicker barrel with a darker swatch; camo blurred, contrast −20%, 22% pull to AD olive, +45% brightness. 4.2k tris, 0.47 MB. Barrel recoil now scaled to world units. Turret yaw still not driven.

## 2026-12-04 — Terrain slice (AD steps 1–2: ground + river/bridges)
- Owner: playfield looked "cute" and did not follow the AD. Replaced checker grass + flat decals with one painted ground canvas (terrain.ts): broad sage/olive variation, dry patches, worn dirt tracks with shoulders and light ruts curving into trampled HQ/outpost aprons, soft contact shading, forest-floor framing outside the playable bounds.
- River is now a shallow channel (presentation only) with damp eased banks, muted teal water with edge band, granite clusters along the banks. Bridges rebuilt in concrete: deck panels, low parapets with posts, girders, piers, wing walls — same two footprints.
- No gameplay/collision changes. Scene tris ~75k → ~93k (ground grid), draw calls unchanged ±2.
- Not done yet: AD step 3 (HQ/outpost real models + damage states) and step 4 (trees/props).

## 2026-12-04 — Outpost models (intact + ruin)
- Owner delivered two AI outposts (intact with gun turret, 397k tris; ruin, 142k tris). Raw decimation failed (non-manifold AI meshes), so in Blender: intact = clean hand-built proxy (tapered chamfered bunker, parapet, turret ring; turret + barrel nodes, 180 tris) with the AI albedo baked on; ruin = 1.1k-tri raycast heightfield with baked albedo. Both 512² JPEG, < 150 KB.
- Runtime: manifest `structures` section; towers swap to the GLB with a team-coloured ground frame (team readability without painting the model); turret tracks its target; below 50 % HP the tower smoulders; destroyed shows the ruin model + scorch. HQ still greybox.
- Strv 121 camo brightened ~20 % (looked dark in-game).
- 2026-12-04: owner delivered a razed foundation. Outpost now has three states: intact (≥50 % HP, turret tracks), damaged shell (<50 %, smoulders; swap with a small blast), razed foundation + scorch (destroyed). Razed = 0.9k-tri heightfield, baked albedo.

## 2026-12-04 — Owner feedback on outposts
- Damaged shell too dark → albedo brightened ~1.6× with a concrete tint.
- "Odd circles" around destroyed towers → removed the scorch decal under the razed model and the three explosion scorch marks on tower destruction; contact shading under outposts tightened.
- **Gameplay change (owner request):** outposts moved back from z 9.6 to 11.6 (closer to level with the HQ at 13.6). ARENA_VERSION arena-v2. Balance lab (40 bot matches, same seeds): decided by outposts 16→24, HQ destroyed 0→5, sudden death 12→9, draws 1→0; seat balance 20/20. Post-outpost deploy pocket grows accordingly (depth ≤ outpost z).
- 2026-12-04: HQ model from owner (375k tris AI) → clean proxy with baked albedo, turret + barrel nodes, 52 KB. HQ has no damaged/razed models yet: damaged = intact + smoke; destroyed reuses the outpost foundation scaled to the HQ footprint.
- 2026-12-04: HQ damaged + destroyed delivered. Damaged = AI albedo baked onto the intact HQ proxy (46 KB); destroyed = 1.6k-tri heightfield (209 KB). HQ now has the same three states as outposts.
- 2026-12-04: props from owner (AI bridge, rock cluster, broadleaf tree). Bridge = game-proportioned proxy (3.0 m walkable deck, top at y 0.05) with AI albedo baked across, placed on both footprints (procedural bridges hidden when loaded). Rock = 196-tri heightfield, instanced on banks/edges. Tree = 170-tri proxy, used on alternate spots next to the procedural conifers (AD asks for conifers; broadleaf is a variant, flagged for owner). All three < 45 KB.

## 2026-12-04 — Water shader + weathered battlefield (owner: "less cute")
- Water: Lambert patched via onBeforeCompile (keeps lighting/shadows): depth tint, two scrolling fbm layers, broken bank foam, sparse emissive glints. No reflection/refraction passes (AD).
- Ground: more muted base, more trampled wear in the middle third, tank-track pairs across the grass, muddy bridge approaches, 15 irregular shell craters + scorch (flat decals, no cover implication), final 18 % desaturation grade.
- Bench: ~125k tris, ~103 draw calls (AD hypothesis ~100) — merge structure meshes if real devices need headroom.

## 2026-12-04 — Super-unit: Tiger II (owner, from Lord's design input)
- Owner picked the super-tank idea first and asked for a WWII heavy (Elefant / Königstiger). Chose **Tiger II** (turreted, iconic). Card `tiger2`, offensive ground, 8 Supply, 3800 HP (2.7× Strv 121), speed 0.55 (55 %), radius 1.05 (≈ twice a tank), weapon hits all ground + towers hard and slowly (380 structure / 2.6 s, range 4.6). Not a building-only targeter: it flattens defenders too — the answer must be anti-armor, mines or air.
- Scenario tests: unanswered it razes an outpost; beats a Strv 121 head-on; two anti-armor teams (6 Supply) stop it before the outpost. BALANCE_VERSION bal-0.8.0.
- Codex entry sourced (Wikipedia, Tank Encyclopedia, The Tank Museum). Greybox model in Dunkelgelb with ambush stripes; no portrait yet (role icon fallback).
- Granted to every profile for testing (GRANTED_CARDS) until it gets a place on the unlock track. Bots don't use it yet.
- Next ideas from the same input, parked: terrain feature (hill) and unit-garrisons-tower combo.
- 2026-12-04: Strf 9040, Gepard and Mi-24 Hind GLBs from owner (AI). Blender: remesh + decimate (2.3–2.6k tris), baked 512 albedo; turret nodes split and barrels rebuilt (40 mm; Gepard twin 35 mm); Hind AI rotor removed and a spinning 5-blade rotor node rebuilt. Manifest `brightness` lifts dark AI albedos at load; Gepard/Strf scaled up slightly (barrels inflate the length fit).
- 2026-12-04: Tiger II GLB from owner (AI). Blender cleanup like the other vehicles (2.75k tris, turret + rebuilt 8.8 cm barrel); owner asked for the beige of the greybox → albedo desaturated and pulled toward Dunkelgelb, plus manifest brightness 1.45.

## 2026-12-04 — Four new cards (owner pick from RA2 archetypes → real units)
- **Strb 90** (`strb90`, 3 Supply): placement rule `river` (channel only, clear of bridges). Patrols bank to bank, fights only what is already in reach (never leaves the water), separate collision layer, clamped to the channel. HMG profile vs infantry/light. Targetable as a light vehicle.
- **RBS 70** (`rbs70`, 3): infantry missile team, air-only weapon (300, 1.6 s, 6.5 m): helicopters and in-flight sorties; ignores ground.
- **Hkp 4** (`hkp4`, 6): placement rule `anyGround` (any dry ground, clear of structures — incl. the enemy half). Starts at the owner's baseline, flies straight to the point, hovers 0.8 s and unloads two Rifle Sections, flies home and leaves. Unarmed; can be shot down by Gepard/RBS 70/Draken/towers on the way.
- **Ksp 58 team** (`mg58`, 3): digs in after 1.2 s stationary in contact → weapon doubles (48/28/4/24, range 4.8) and it cannot move; packs up over 0.8 s with nothing to shoot. A first, simple "garrison"-style mechanic.
- Sourced codex entries; greybox models (boat at the waterline with wake, tandem-rotor Hkp 4 that settles low while unloading, MG team with sandbag ring when dug in, RBS 70 tripod team). New deploy-zone mode for the river.
- Tests: placement rules, boat patrol/clamp/fire, RBS 70 vs Hind, Hkp 4 drop + leave, Gepard shoots Hkp 4 down, MG digs in. BALANCE_VERSION bal-0.9.0. Bots don't use the new cards; all four granted to every profile for testing. Lab (starter decks) unchanged: 20/20, 0 replay mismatches.
- Tiger II portrait added (owner image).

## 2026-12-04 — Deploy race fix (owner bug: "content bal-0.9.0 ≠ client bal-0.8.0", "Match not running")
- Cause: Render (server) goes live ~1–2 min before GitHub Pages (client). The old client reloaded once on mismatch, got the still-old Pages build, then gave up. The earlier mid-match disconnect was the server restarting for the deploy (rooms are in memory).
- Fix: the build emits `version.json`; on mismatch the client polls it (5–10 s, up to ~5 min) and hard-reloads as soon as the matching client is live, with a friendly banner meanwhile.
- Known limit: a server deploy still ends matches in progress.
- 2026-12-04: second GLB batch from owner: Draken, Willys Jeep, bunker, two soldiers (WWI-style khaki with Brodie helmet → Rifle Section, matching its UK/SMLE codex; modern camo → anti-armor, RBS 70, Ksp 58 teams), spruce, pine. Soldiers decimated to 420 tris and composed into section models with simple weapons; bunker as heightfield (door to the rear); spruce/pine as low proxies replacing the procedural conifers and the broadleaf variant. Soldiers stay in the AI's T-pose (no rig) — flagged.

## 2026-12-04 — Owner playtest feedback + match statistics
- **Tiger II "helt op"** → nerfed: HP 3800→3000, speed 0.55→0.5, damage 45/260/300/380→40/200/220/300, interval 2.6→3.0 s, range 4.6→4.4.
- **Strb 90 could not scratch bunkers** (structure damage 0) → structure 10 (chips, doesn't win the trade). Card icon was a car → new `roles/naval` boat icon; RBS 70 now shows the air-defense icon.
- **Match statistics for balancing:** the simulation now attributes every hit (card or tower) and keeps per-slot deploys, unit damage, structure damage and kills (not in checksum/replay). The server records one anonymous summary per finished match (mode/bot level, decks, winner/reason, duration, per-card stats; no names/ids/room codes): in memory (last 2000), a `[matchstats]` log line, optional JSONL file via WARLINE_STATS_FILE. `GET /stats` returns per-card aggregates for the current content version (win rate when deployed, damage per deploy, tower damage per deploy, kills) + recent matches.
- Limit: Render's disk/memory reset on deploy → stats survive only in logs until a database is added.
- BALANCE_VERSION bal-0.9.1.
- 2026-12-04: nine more portraits cut from an owner-supplied contact sheet (Anti-armor, Mines, Viggen, Barrage, Covering Fire, Strb 90, RBS 70, Hkp 4, Ksp 58); every card now has a portrait. Cells were ~333 px tall, so the 512 versions are upscaled (softer than the others).

## 2026-12-04 — Animated infantry (Mixamo) + Viggen GLB
- Owner rigged/animated two AI soldiers in Mixamo (Idle/Walk/Fire/Death). Claude: clean 1.3k-tri remesh with weights transferred from the Mixamo skin, root motion removed, simple weapon on the right hand; one GLB per soldier with all four clips (`public/models/anim/`).
- Rifle Section = khaki soldier ×5, Anti-armor = modern soldier ×3 (chunkier tube). Clip by state: moving → Walk, fired in the last 0.9 s → Fire, else Idle. Soldiers fall one by one as squad HP drops; the rest play Death when the unit is removed. Hkp 4 drop troops use the rifle squad. `?noanim` disables, static GLB stays as fallback.
- Cost: skinned soldiers are not instanced (one draw call each). Watch the phone stress bench.
- AJ 37 Viggen GLB installed (1.7k tris, 512 albedo).

## 2026-12-04 — Match stats to Supabase
- Owner: "sätta upp supabase så länge, för då kan vi se hur många som spelar". Server inserts each anonymous match summary into Supabase `matches` when `SUPABASE_URL` + `SUPABASE_SERVICE_KEY` are set, and loads the newest 2000 on boot. `/stats` adds `backend`, `liveRooms`, `perDay`. Setup: docs/ops/SUPABASE.md.

## 2026-12-04 — Telemetry dashboard
- Supabase fix: new projects don't grant table rights to `service_role`, so inserts/loads got 403. Granted SELECT/INSERT on `matches` (+ sequence); SQL in docs/ops/SUPABASE.md updated.
- Dashboard "WARLINE telemetri" (Claude Data artifact) reads `matches` live through the owner's Supabase connector: matches per day/version, seat balance, match outcomes, per-card win rate / deck rate / damage per deploy / kills per version. Cards with <10 matches are greyed out; win rate >60 % red, <40 % yellow.

## 2026-12-04 — Unique players, Draken art, home-screen icon
- Owner: "unika spelare, med namn om det går". Client sends an anonymous random per-device `playerId` (localStorage) with join; match summaries now carry each human player's `playerId` + display name (bots flagged). No accounts, emails or IPs. Only matches from this version on have it.
- Draken card portrait replaced with the owner's archipelago image.
- Favicon, apple-touch-icon and web manifest (standalone, portrait) from the owner's tank/commander image, so "Add to Home Screen" gives a proper icon and full-screen app.

## 2026-12-04 — Strb 90 rework, matchups on cards (bal-0.10.0)
- Owner picked options 1 + 2: Strb 90 lands one Rifle Section on the enemy bank 1.2 s after deploy (once; uncounted drop like Hkp 4 cargo), and fires an RBS 17 missile (6.5 m range, 4.5 s cooldown; light 150 / armor 180 / structure 160) at vehicles and bunkers alongside its gun. Codex notes RBS 17 is used by the amphibious troops today; a boat-mounted RBS 18 is planned (Naval News 2024).
- Card detail (deck builder) shows Strong vs / Weak vs from the codex. "Temporary generated art" note removed (owner).
- Unlock popup now shows the real card portrait.

## 2026-12-05 — Telemetry nerf: Tiger II and Strb 90 (bal-0.11.0)
- Owner: "Stridsbåt och Tiger II är helt overpowered". Data: 11 matches in Supabase (8 with Tiger II, 5 with Strb 90; small sample, same top player always seat 0).
  - Tiger II ≈ 3,000 damage per deploy, a third of it into towers: hp 3000 → 2400, structure damage 300 → 200, reload 3.0 → 3.3 s.
  - Strb 90 ≈ 1,900 damage per deploy at 3 supply (best value in the game, mostly unanswered on the river): supply 3 → 4, hp 700 → 560, gun 40/34 → 28/26 (infantry/light), RBS 17 every 6 s at 120/150/130 (was 4.5 s, 150/180/160). Landing unchanged.

## 2026-12-05 — Elo ranking + in-game scoreboard
- Owner: "Fixa allt detta och bygg en scoreboard i spelet". Elo per anonymous device id: start 1000, K 40 for the first 10 games then 24; only finished PvP between two different devices counts (forfeits included), bot battles never. Stored in Supabase `ratings` (memory fallback in dev/tests).
- Server sends each player their change after the match (`rating` message, shown on the result screen as "Rating 1020 (+20)"). `GET /leaderboard?me=` returns the top 50 + your rank; device ids are never sent out (the id is the device's only credential).
- The placeholder "Operations" tab became "Ranking" (scoreboard).
- Known limits: clearing the browser or a new phone starts over at 1000; new ids can be made at will. Fine among friends; real accounts needed before an open ladder.
- 2026-12-05 later: owner wants Elo vs bots too. Bots are fixed-rating opponents (Easy 700, Normal 900, Hard 1100) that never move; bot games use half the K-factor so PvP still weighs most. The result screen shows the change after bot battles as well.

## 2026-12-05 — Bot no longer bombs empty ground
- Owner: bots often dropped Viggen right outside a tower with nothing there. Cause: with supply capped the bot "cycled" its least useful card, Viggen first, onto a fixed spot. Now strikes (Viggen, Barrage) only go at the most valuable enemy group on the enemy half, else at the weakest standing enemy outpost, else they wait; cheap cards are cycled first.

## 2026-12-05 — Two bug fixes from play
- Strv 121 stuck at its own Outpost in PvP: units on the outer side of their own Outpost were routed to the inner side, i.e. through it. They now pass on the side they are on (inner when centred or the outer gap is too narrow). Regression test I1b.
- Mode sheet off-screen on an iPhone: bottom sheets are now pinned to the visible viewport (visualViewport height/offset) instead of relying on the dialog's default placement; e2e checks the sheet fits at 393×852, 375×667, 393×700 (Chromium; the iPhone case needs a check on the device).

## 2026-12-05 — Tempo test + PvP fairness (owner feedback from his sons and Lord)
- Fairness: every card is available in PvP; unlocks only gate bot battles (deck builder lets you add locked cards, marked "PvP"). Eras are deferred until there are enough cards per era.
- Tempo: Supply is already faster than Clash Royale (2.3 s vs 2.8 s), so we measure before changing. Telemetry per match: tempo preset, seconds to first contact, every deploy time per player. Three presets selectable in Choose mode → "Tempo test" (applies to battles you start): Standard, Fast units (+25 % unit speed), Fast supply (1.8 s / 0.9 s / 0.45 s). Compared in the telemetry dashboard.
- Next (agreed order): Bunker + Anti-armor garrison combo, then Highlands arena, then an Archipelago greybox.
