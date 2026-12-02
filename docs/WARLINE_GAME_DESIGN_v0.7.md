# WARLINE — Game Design & Build Brief

**Version 0.7 — Locked Three.js / TypeScript / Colyseus architecture; server-authoritative multiplayer from day one (2026-12-02).**

> v0.7 retains the game design reconciled with the original six-slide `Wargame Royale.pptx` in v0.6, including the 12-card MVP, 28-card initial content target, authentic collections, jets, defensive/boost cards and stylized visual direction. The owner has selected Three.js and multiplayer-first architecture. This revision supersedes all earlier instructions to build a custom WebGL renderer, prohibit external runtime libraries, or defer networked PvP until after a single-player game is complete. The technical stack and authority boundaries are locked; numeric tick, sync and rendering budgets are starting targets to validate. No implementation or performance verification is implied by this design revision.

## START HERE — AUTHORITATIVE BUILD DECISIONS

Read this entire document before building. The following decisions take precedence over older screenshots, earlier drafts and example numbers. The original source brief is `Wargame Royale.pptx` (especially slides 3–6); its three-crossing MVP, rank/cost scaling and ticket powerups are historical design candidates rather than locked baseline rules.

- **Product:** mobile-first competitive 1v1, iOS/Android as the intended primary product; browser-first Three.js/WebGL 2 prototype, desktop/browser as secondary distribution with the same game rules. No PC RTS micro-control. Portrait, fixed near-top-down orthographic camera; the whole playable arena is visible.
- **Arena:** exactly two ground crossings, two forward outposts and one HQ per player. Geometrically fair and symmetric playable space; neutral river across the center. Friendly player at the bottom, enemy at the top. Do not add a third lane, control-point scoring or permanent resource generators to the baseline.
- **Style:** **Clash Royale in rendering complexity and readability; Wargame in military identity.** Stylized Military Miniatures, not photorealistic war terrain. Real vehicles and authentic markings rendered as deliberate simplified 3D assets with clean shapes and large material regions. See V01.
- **Core interaction:** eight-card deck, four in hand, one next card, 10 Supply cap. Drag and drop or tap/tap. Autonomous unit behavior, clear counterplay, short matches, no per-unit micro-orders.
- **Card taxonomy:** Offensive, Defensive, Boosts and Strikes. Gameplay roles remain a separate axis; a defensive unit can move, and a strike can be an actual jet sortie.
- **Technology (locked):** strict TypeScript, Three.js `WebGLRenderer` (WebGL 2), Vite, React/CSS for UI, Node.js and Colyseus over WebSocket, a shared headless TypeScript simulation, glTF/GLB assets, Web Audio, Vitest and Playwright. Capacitor is the selected mobile packaging path, subject to a real-device feasibility gate. See ENGINE for architecture and versioning rules.
- **Multiplayer (locked):** the server owns all match rules and results from the first implementation. Two independent clients connecting to the same authoritative room over a real network transport is a mandatory early gate, before building the full gameplay MVP. Both humans and bots submit the same legal commands. No client-authoritative damage, Supply, clock, card cycling or win conditions. Offline simulation/test adapters are optional and must reuse the same simulation, never become a separate game.
- **First playable MVP:** the 12-card pool listed in GAMEPLAY DESIGN, a full match between two humans in an authoritative room (including a simple private join flow), a rule-obeying server-side bot mode, and a playable representative visual slice. No fake live players or mocked network acceptance. Public queues, production accounts, global ranked services and the full collection can wait.
- **Collection:** historically authentic equipment variants, regimental/squadron editions, liveries and uniforms; cosmetic identity separated from gameplay balance. Sweden is a deep reference collection, not a faction restriction. Native-language, unit-specific VO remains required for finished equipment cards.
- **Open hypotheses:** temporary neutral Supply pickups, rank versus cost, additional defensive structures, and more complex terrain behavior. None is required for baseline combat. Enable only in isolated test configurations and record evidence before changing the baseline.

**Build order:** technical/mobile feasibility and two-client authoritative connection first, then the thin playable match, ground counters, air counters, 12-card MVP and visual vertical slice. Add content only after the MVP is fun and understandable. Use the existing repository if provided, commit small tested changes, maintain `STATUS.md`, and never substitute a screenshot for real playable functionality. Follow the mandatory milestones and exit criteria in BUILDING PHASE. Do not replace the chosen stack without an explicit owner decision.

> Working title. This document is the design direction and execution brief for building a complete, high-quality browser game. Treat the gameplay requirements as the initial source of truth. Research, prototype, test and refine the numerical balance rather than treating initial tuning values as final.

## THE MISSION

Build a high-quality, complete, mobile-first real-time military strategy arena game, initially in the browser, inspired by the accessibility, pacing, tactical depth and card deployment of Clash Royale, but with its own identity, visual direction and combined-arms gameplay.

Instead of fantasy characters, players collect and deploy recognizable military units from different nations and historical eras. A British infantry section, a French Renault FT, a Soviet T-34, an American Willys Jeep, a Swedish Strv 103, a Mi-24 helicopter and a modern attack helicopter should all be able to coexist on the same battlefield.

The fantasy is not to recreate a particular historical war. It is to command an extraordinary collection of military machines, build a clever army and win fast, dramatic battles through deployment, timing, positioning, resource management and combined arms.

The collection must have emotional value beyond owning a particular vehicle type. A former conscript should be able to recognize the regiment, equipment and period they remember; a military aviation enthusiast should be able to collect a specific squadron and aircraft livery; a scale-model collector should appreciate the accuracy of markings, uniform details and variants. Give each unit its own recognizable crew or soldier voice in the language of its represented service, with historically appropriate vocabulary. A Swedish tank crew should sound Swedish, a French crew French and a Soviet crew appropriate to its documented language context. Build two mutually reinforcing reasons to return: the desire to build a personally meaningful collection and the desire to become a better competitive player.

**Make a game that is easy to understand in the first match, but rewarding to master over hundreds of matches.** Build an actual game, not a visual prototype, a static UI demonstration or a collection of technical experiments.

## PLATFORM AND CONSTRAINTS

- Mobile-first product (iOS and Android), browser-first implementation, with an excellent one-handed touch experience and mouse support on desktop. Portrait 9:16 reference framing with responsive safe areas; keep the same gameplay visibility and proportions across screen sizes. Desktop is a secondary presentation, not a different ruleset.
- Use Three.js `WebGLRenderer` on WebGL 2 for the real-time 3D client; TypeScript (strict), Vite and React/CSS for the application. Use established Three.js APIs, glTF loaders and scene/material systems, not a custom low-level WebGL renderer. Implement WARLINE-specific gameplay, tools and presentation on top of those libraries. Do not introduce a second game engine, React Three Fiber, WebGPU-only requirements or a custom physics engine as baseline dependencies.
- Use real-time stylized 3D military miniatures. The rendering complexity, scale hierarchy and readability should be much closer to Clash Royale than Wargame; the silhouettes, proportions, markings and military identity should be inspired by Wargame. Do not pursue photorealism in combat. Use simple meshes, broad material blocks, coherent baked/cheap lighting and restrained effects.
- Keep loading fast and the engine lightweight, modular and extendable. Target 60 FPS on representative modern devices and a stable, playable 30 FPS on lower-performance mobile devices. Measure rather than assume performance.
- The first playable build must support two real clients in one server-authoritative Colyseus room and a clearly labeled bot match on the same rules. A local development server must run without accounts or paid services. Actual networked PvP is mandatory for the MVP; public hosting, public queues, production accounts and persistent progression are later deliverables. Never represent bots as live human opponents.
- Do not depend on external image or model generation services at runtime. Generated or authored assets must be stored and loaded locally.
- Preserve the existing repository and its conventions if one exists. Build reusable systems rather than one-off scripts and hard-coded scenes.

## FIRST PART: RESEARCH

Before committing to the production direction, research and study existing games and relevant technical approaches. Create a short, concrete research document with observations, implications for this game and decisions. Do not copy their interfaces, artwork, proprietary assets, branding or exact rules.

Study the following as references:

| Reference | What to study |
| --- | --- |
| Clash Royale | Readability, card deployment, resource economy, counterplay, short match structure, deck rotation, onboarding and the clarity of cause and effect. |
| Command & Conquer: Rivals | Mobile-friendly military strategy, battlefield control, unit readability and tactical interactions. |
| World in Conflict | Combined-arms identity, military atmosphere, vehicle behavior, battlefield feedback and cinematic effects. |
| Wargame: AirLand Battle / Red Dragon | Distinct military unit silhouettes, force composition and the relationship between ground units, armor, helicopters and aircraft. Simplify heavily for short arena matches. |
| Advance Wars | Recognizable unit roles, understandable counters, friendly visual abstraction and clarity at small scales. |

Research the visual characteristics and historical silhouettes of military equipment across World War I, World War II, the Cold War and the modern era. Include exact model variants, historical unit affiliations, liveries, uniforms, insignia, vehicle numbers and dated visual references. Focus on public historical and visual documentation, not real-world operational guidance or technical performance simulation. Study military museums, archives and enthusiast collections; document source quality and image/asset usage rights. Also study the collection and inspection experiences in World of Tanks and War Thunder, without adopting any progression system that compromises competitive fairness.

Research historic speech, public archival recordings where rights allow, period vocabulary, pronunciation, callsign conventions and service-branch differences. Treat these as creative reference, not as instructions for contemporary military communications. Work with native-language reviewers. Do not copy existing game dialogue, real identifiable voices or actual operational recordings without permission.

Research Three.js WebGLRenderer and glTF workflows, Colyseus rooms/state visibility/reconnection, TypeScript shared package architecture, Capacitor WebView compatibility, instancing, animation, deterministic server simulation, spatial queries, lane navigation, target selection, particle effects, mobile profiling and browser audio. Study the current official documentation of the selected libraries, verify mutually compatible versions, and record exact versions and known limitations before implementation. This is validation of the locked stack, not a fresh engine-selection exercise. See ENGINE for technical scope.

At the end of research, document which ideas are adopted, adapted or rejected. Produce a concise production plan and identify the biggest unknowns that should be resolved through playable prototypes.

## SECOND PART: REFERENCE & DESIGN

### Design pillars

1. **Combined arms, not raw power.** Infantry, armor, artillery, helicopters, aircraft and air defense must each have a purpose. No unit should be the universal answer to every threat.
2. **Every unit has a history and an identity.** Recognizable silhouettes, authentic model variants, historically grounded regimental liveries, uniforms and markings make units desirable beyond their statistics. The collection should feel like a personal military museum, not a catalog of arbitrary recolors.
3. **Fast, readable tactical battles.** Players should understand what is happening, why they won or lost an engagement and what they can do differently next time.
4. **Accessible depth.** Deployment is simple; mastery comes from timing, resource management, lane pressure, counters and knowing the opponent's available options.
5. **Stylized Military Miniatures.** A compact, lively military diorama with clear silhouettes, bold material separation and controlled effects, achievable on mobile. Fidelity means recognizable identity and coherent motion, not photorealistic surface detail.
6. **Authenticity can be heard.** Every playable equipment/personnel card has a distinctive voice-over identity, delivered in the language of the represented military unit and informed by its era, service branch and role.
7. **Competitive integrity is non-negotiable.** Collecting conveys identity and prestige; the competitive edge comes from skill, knowledge, deck construction and execution, never from buying stronger equipment or harder-to-read cosmetics.

### World and theme

WARLINE is set in an imagined competitive military arena where units from different eras can meet without a historical contradiction. The game is a stylized military sandbox, not a reenactment or a simulation of real-world conflicts. Nations and eras are part of the collection, personality and visual identity of each unit. Players are free to mix them in a single deck.

There is no need for a complex narrative in the first version. Establish the player as a commander assembling a collection of iconic military units and testing combinations against other commanders. Avoid supernatural time-travel exposition unless it meaningfully improves the game later.

The atmosphere should be grounded, tactile, premium and adventurous. Do not glorify real-world atrocities or political ideologies. Avoid graphic injury, real extremist insignia and national stereotypes. Defeated infantry and vehicles are represented through stylized game feedback, not gore.

### Art direction — Stylized Military Miniatures (locked v0.6)

**Clash Royale in rendering complexity and readability; Wargame in military identity.** Build a deliberate stylized 3D miniature military world, not a photorealistic scene reduced to phone size. It should look like a high-quality mobile strategy game with historically recognizable equipment, not a cartoon parody, a generic green plastic army or a cinematic concept painting.

- **Shapes:** authentic overall tank hull, turret, track layout, aircraft wing planform, rotor arrangement and vehicle proportions. Simplify small mechanical parts into strong volumes; use clean bevels and modest readability exaggeration (e.g. slightly thicker barrels and infantry silhouettes). A Strv 103, Strv 121 and Tiger must read as different vehicles at match zoom. Preserve characteristic geometry, never just recolor a generic tank.
- **Materials:** matte painted metal, dark rubber, simple glass and cloth, coherent broad camouflage shapes. Avoid high-frequency scratches, noise, phototextures, tiny rivets and complex layered PBR. Important historical markings can be simplified in match LOD, but full verified detail belongs in the collection view.
- **Environment:** a compact, landscaped Nordic/temperate European military training arena. Broad clean grass planes, simple dirt paths, a narrow blue-green river, two clear bridges, stylized conifers in chunky clustered volumes at the margins, a few sculpted granite rocks. Keep the lanes and center visually calm. No dense grass, rubble fields, photogrammetry, detailed tree branches or clutter. Terrain decoration must not imply unimplemented cover or concealment.
- **Lighting:** bright readable daytime, a single consistent warm directional light, cool ambient fill and compact soft contact shadows. Prefer baked AO/vertex shading and simple dynamic grounding; no dependence on high-end reflections, volumetric fog, GI or expensive post-processing.
- **Combat:** short bright muzzle flashes, a few clearly readable trails, compact graphic smoke puffs, simplified impact effects, grounded rotor and jet shadows. VFX are sparse and purposeful; never obscure an approaching unit or UI. No gore.
- **Camera:** fixed near-top-down orthographic camera, no horizon, no battle pan/zoom, no shake. Start at roughly 70–80 degrees downward from horizontal, then test on real phone screens. Terrain and buildings must be visually comprehensible from this angle. Keep inspection/cinematic camera movement outside live combat.
- **Collection:** the same equipment silhouette and colors, with a higher-detail inspection LOD and verified markings. Separate model identity from asset fidelity; do not make a playable unit look different from its collection portrait.

### Visual direction board — V01 to V07 (reference targets)

Reference inputs: original `Wargame Royale.pptx` slides 2–3 (Clash Royale layout and Wargame military subject matter), [Wargame: Red Dragon](https://store.steampowered.com/app/251060/Wargame_Red_Dragon/) and Clash Royale's mobile gameplay. External references are for study only, never assets to copy. The prior photorealistic WARLINE concepts are superseded for the battlefield; their dark, card-based UI remains useful inspiration.

#### Visual pillars

| Pillar | Must show | Reject |
| --- | --- | --- |
| Stylized military miniatures | Distinct real-world silhouettes, clean beveled meshes, broad camouflage, compact uniform groups | Photo-real terrain, generic invented tanks, caricatured vehicles |
| Mobile tactical clarity | Two obvious routes, open play area, deliberate scale hierarchy, color-independent team cues | Tiny dots, cluttered forest, oversized aircraft, dense text labels |
| Military identity | Verified historical liveries and markings, realistic forms, native-language voices, service-specific details | Faction-painted historical vehicles, arbitrary markings, anonymous recolors |
| Premium mobile UI | Dark graphite, clear icons, high-contrast type, four large cards, visible Supply and next card | Desktop RTS toolbars, cramped fifth card, tiny controls, fake status/connection indicators |

**Palette direction:** grassy olive and sage (#7C9254, #9DAA70), pale compacted dirt (#B7A17A), teal water (#4D91A0), muted concrete (#9A9B8B), authentic military greens/grays, graphite UI (#22272B), off-white text (#E5E8E6). Team markers are cool blue vs warm red/orange, supported by shapes. Saturation is intentional, restrained and more separated than a photograph. Palette is a proposal, not measured color data.

#### V01 — The actual match (highest priority)

**Create and validate a mobile gameplay target, not marketing art.** Use portrait 9:16, full playable arena, fixed 70–80 degree downward orthographic projection and almost zero yaw. No phone frame, no horizon, no cinematic foreground. The enemy HQ is top center and the friendly HQ bottom center; two forward outposts on each side face the two crossings. The river divides the playable space equally. Exactly two bridges, on symmetric left and right routes. No A/B capture circles, flags or supply crates in the baseline target. No hidden or off-screen lane. Paths and collision boundaries must be clear without a grid.

Composition: generous open grassy space within the arena, dirt paths and a restrained Nordic setting around the edges. Small groups of clean sculpted conifers and a few rocks or a compact red timber shed may establish character without occupying playable space. Show a friendly Strv 121 and Strf 9040 with riflemen, an enemy tank and anti-armor group, an enemy Mi-24 with an opposing Gepard, and a short visible Viggen sortie if the composition remains readable. Keep vehicles distinct, believable and similarly scaled on both halves. Air assets must be only modestly larger than tanks and cast separate, small grounding shadows. Keep the match moment mechanically plausible; no clutter for the sake of spectacle.

HUD: enemy/player identity, compact timer (2:14), public outpost count, minimal health bars, blue/red ownership symbols separate from vehicle paint. No card levels or rank-dependent stats in combat. Bottom: four playable cards (Strv 121 **5**, Rifle Section **2**, Gepard **4**, AJ 37 Viggen **4**), small NEXT preview (Willys Jeep **2**), clearly labeled SUPPLY **7/10** with ten segments, one-handed touch targets. The selected cards, visible units and next preview may reflect a legal mid-match deck rotation. Use authentic-looking simplified 3D renders of the same unit model family as portraits. Use graphite rather than copying the Clash Royale UI. The UI should remain readable with a thumb over part of the lower area; no browser chrome, phone status bars, or fake LIVE PVP indicator.

Target validation: view at 390 CSS px wide (including 390 x 844 safe-area test), not just at high resolution. Initial screen-size targets: tank body plus barrel about 32–45 px long, light vehicle 24–32 px, infantry groups about 24–36 px across, helicopter/jet approximately 40–58 px across depending on silhouette. Keep total simultaneous visible units controlled. Evaluate recognition in actual captures, not in an enlarged art crop. Allocate approximately 7–9% height to top HUD, 72–76% to the battlefield, and 16–20% to cards/Supply; allow safe-area adjustments without hiding the arena or the hand. Desktop may show neutral margins outside the same playable view, never extra combat vision.

```text
                  ENEMY PLAYER  |  2:14
                       [ HQ ]
               [ OUTPOST ] [ OUTPOST ]
                    |           |
               AT / armor     Hind (air)
       ~~~~~~~~~[BRIDGE]~~~~~[BRIDGE]~~~~~~~~~
                 Strv 121     Strf + rifle
                    |           Gepard
               [ OUTPOST ] [ OUTPOST ]
                       [ HQ ]
               SUPPLY 7/10    NEXT: JEEP
              [STRV] [RIFLE] [GEPARD] [VIGGEN]
                 5      2       4       4
```

The concept is a candidate reference, not an engine screenshot or proof of device performance. Place the new portrait image under `main-ref/visual/V01_MOBILE_GAMEPLAY_TARGET.png` after review; if supplied with a different filename, rename it and record its provenance. Any conflicting details in a generated image (including card costs, bridge count, scale, capture markers or UI text) are subordinate to the written rules. After user approval, lock V01 in the reference index. If the image has not yet been received or approved, proceed with the greybox and use this written art target; do not claim a visual lock.

#### V02 — Counterplay close-up

Landscape 16:9 production reference: same locked rural battlefield, same vehicle meshes and lighting. Show a Strv 121 near a crossing with a clearly telegraphed game counter from the Anti-armor Section (or T-34 versus 6-pounder after full-roster expansion), while a rifle group approaches on the ground route. Use purposeful gun recoil, a brief impact flash, small health response and clearly differentiated silhouettes. Produce a second crop at the actual gameplay camera. The close-up is marketing/animation reference only; gameplay readability is judged at normal zoom.

#### V03 — Combined arms: air and ground

Landscape 16:9 reference from the same world. Show a Mi-24 moving over a ground push, a Gepard (or later M16) presenting a readable anti-air response and a brief distant aircraft pass. Natural rotor motion, a visible ground shadow, a short tracer/impact cue and restrained dust communicate layers. Aircraft must be unmistakable even during a short pass. Avoid oversized explosions, chaotic effects and invented weapons. Produce a normal-zoom crop as the implementation reference.

#### V04 — Field Museum: authentic equipment and collection

Portrait mobile and landscape desktop variants. A premium, neutral hangar or open inspection pad with soft directional light, dark understated UI and a large rotatable Strv 121. Include equipment name, nation, era, role, collection/edition selector and a concise provenance section. P 10 livery, vehicle number, insignia and dates must come from verified public references before being labeled authentic; otherwise use a clearly labeled research candidate without invented markings. Show a second example with F 18 Draken and an international edition to prove the system is not Sweden-only. The model and materials should be the same visual family as the match, with a higher-detail inspection LOD where justified. The gameplay card remains unchanged when selecting a compatible historical edition.

#### V05 — Deck builder and card hierarchy

Portrait UI, dark graphite and precise typography. Top area shows eight deck slots and average Supply, middle area shows a collection filtered by nation, era and gameplay role. Use readable clean stylized 3D renders of the actual game models rather than unrelated stock photos. Each card displays Supply, card name, role icon and compact target-layer icon(s); deeper role/counter details open on selection. Show a distinct nonblocking warning for a missing anti-air or anti-armor response. Edition/livery selection is secondary to role and cost. Make the deck builder a place to experiment, not a spreadsheet of detailed weapon specifications.

#### V06 — Motion and feedback sheet

Create a sequence of short visual references with the locked V01 camera and assets: deploy preview, tank movement and turret traverse, infantry group movement, helicopter arrival, fixed-wing sortie telegraph/interception, artillery warning/impact, capped repair feedback, destroyed unit cleanup. Record actual WebGL play for the corresponding implementation. A static image, cinematic video or pre-rendered clip is not a substitute for interactive motion. Keep original-language deployment voices and impact sounds distinct but never necessary to interpret a counter.

#### V07 — Jet aviation: visible, high-speed combined arms

Create a three-frame concept sequence from the locked V01 gameplay camera, not an aerial dogfight viewed from behind a jet. Use the same stylized miniature terrain, simple lighting, models and team overlays. Frame 1: a friendly armored push advances while an incoming Saab 37 Viggen is telegraphed with a clear air-entry indicator and a compact ground strike preview. Frame 2: the aircraft is recognizably visible in the upper render layer, with authentic proportions, readable delta-wing silhouette, a brief ground shadow and a constrained effect trail; a defensive Draken enters to contest it. Frame 3: show either a successful interception before release or an impact and clean fly-out. The sequence must remain understandable without sound, text explanations or slow motion. Show a separate pair of actual-game-size crops contrasting the A-10 and MiG-21 silhouettes after those cards enter production; do not make aircraft into oversized models floating above the map.

Create a supplementary Field Museum lineup of Draken, Viggen, MiG-21 and A-10, using the same real-time model pipeline at inspection LOD and historically researched livery candidates. Avoid invented markings. The aircraft should feel as collectible as the tanks: distinctive airframes, squadron identities, period markings and individual aircraft numbers where documented. Do not copy existing game assets or use a fabricated engine capture. Generate the visual references and label their provenance before approving any of them.

#### Reference locking and visual acceptance

1. Review the supplied v0.6 V01 candidate first; generate alternatives only if it fails review, using the same two-lane game rules. Select one based on mobile readability, distinctive military silhouette fidelity and implementation cost. Do not generate the rest independently before locking V01.
2. Save approved files under `main-ref/visual/` with IDs V01–V07, camera angle, projection, scene layout, lighting and palette. Maintain an index distinguishing external reference, generated concept, approved target and actual engine capture.
3. Implement a small scene containing authentic-looking ground, air and infantry representatives and capture it from exactly the V01 camera at phone and desktop sizes. Compare side-by-side to the reference, not to an unrelated cinematic shot.
4. Independent critic scores silhouette recognition, stylized terrain clarity, lane clarity, team identification, material/lighting coherence, HUD legibility and performance. A beautiful screenshot fails if it makes the game harder to read or differs materially from actual gameplay.
5. Do not spend the full roster's asset budget before a real playable match has passed these checks. If FAL or other generation tools are unavailable, create an original authored mockup and clearly report that the generated reference step was not completed.

### Reference workflow

Start by reviewing any reference images already present in the repository. If no approved references exist, create them. Do not assume the reference image from another project belongs to this game.

Use the available image and video generation tools, including FAL MCP if available, to explore the art direction. Generated imagery is a visual guide, not a substitute for working interactive assets. If those tools are unavailable, proceed using authored sketches, procedural mockups and appropriately licensed references; document the limitation.

Generate or assemble several alternatives for the following reference families:

- The complete battlefield, seen from the actual gameplay camera, including units, UI and both sides of the arena.
- The hero vehicle and the full unit family: infantry, light vehicles, tanks, artillery, anti-air, helicopters and fixed-wing aircraft.
- Terrain, roads, bridges, buildings, foliage, environmental materials and lighting.
- Deployment, movement, firing, damage, destruction, smoke, aircraft passes and victory presentation.
- Main menu, deck builder, card designs, unit collection, HUD and results screen.

Select the best references, lock the visual direction and save it under `main-ref/`. Create an index explaining what each approved image governs. Use locked references as inputs for further reference work. Do not generate each asset independently with a different visual style.

For movement, generate or study short reference clips showing tank treads, independent turret rotation, wheeled vehicles, infantry movement, rotorcraft, fixed-wing flybys and destruction. Translate them into optimized real-time animation systems rather than playing videos during combat.

Before producing the entire roster, build one polished battlefield slice containing infantry, a jeep, a tank, an anti-air unit, a helicopter and a fixed-wing aircraft, all at the V01 mobile camera and rendering budget. Validate scale, camera, legibility, lighting, animation and performance. Lock those conventions before scaling up production.

## GAMEPLAY DESIGN

### Core loop

**Choose and build a deck → enter a short battle → deploy units and counter the opponent → destroy enemy positions → receive results and learn → refine the deck → battle again.**

The player never manually drives a tank or commands individual infantry after deployment. Units move, select targets and fight autonomously. Player decisions are concentrated on what to deploy, when to deploy it and where to deploy it.

### Match structure

The battlefield has exactly two ground lanes, each with a bridge connecting the two sides. Do not add a third crossing. The center is neutral and symmetric; no baseline capture points or powerups. Each player has two Forward Outposts and one central Headquarters (HQ). Both lanes are strategically viable. The map is symmetric for the first release, and terrain must not create invisible advantages.

Ground units are deployed on the player's own half, within clearly indicated valid deployment areas. They move toward the nearest appropriate lane objective, engage enemies according to their unit role and advance toward the HQ when their lane's enemy Outpost falls. Destroying an Outpost opens a defined forward deployment area in that lane, rewarding territorial progress and creating counterattack decisions.

- **Deck:** eight unique gameplay cards (units, emplacements, boosts or sorties); four visible in hand, with the next card previewed.
- **Supply:** shared resource with a capacity of 10, starting at 5. Initial regeneration: 1 Supply every 2.8 seconds; accelerate to 1 every 1.4 seconds in the last minute and overtime. Costs initially range from 2 to 6. All baseline resource income is passive and identical on both sides.
- **Card rotation:** after deployment, the card goes to the back of the deck cycle and the next card enters the hand. Initial order is seeded and recorded so games can be reproduced.
- **Regulation:** three minutes. Destroying the enemy HQ wins at the end of the current simulation tick; simultaneous HQ destruction is a draw. Otherwise the player who has destroyed more enemy Outposts at the end of regulation wins.
- **Overtime:** if Outpost destruction is tied, play up to 60 additional seconds. The first player to destroy an enemy Outpost wins at the end of the current simulation tick, unless an HQ is also destroyed, in which case the HQ rule takes precedence. If both sides destroy the same number of Outposts in the same tick and neither HQ falls, continue overtime.
- **Final tiebreak:** if overtime expires, compare total damage to the three opposing defensive structures as a percentage of their combined maximum health. Equal values are a draw. Communicate the tiebreak clearly in the HUD.

All values are initial hypotheses for playtesting, not claims about final balance. Never solve a losing player's problem using hidden difficulty adjustment, extra resources or invisible stat bonuses.

### Deployment and targeting

Drag a card onto the arena or select it and tap a valid location. Show a placement preview, the selected unit, Supply cost, valid area and any deployment restriction. Invalid placement must never spend Supply or consume a card.

- **Ground:** infantry, wheeled vehicles, tanks, artillery and ground emplacements use the lane network. A fixed emplacement remains where placed and does not advance. Initial placement determines lane and local positioning. Avoid complex full-map navigation in the first release.
- **Helicopters:** normally persistent low-altitude units that travel along air routes, cross terrain and attack eligible targets. A dedicated unarmed support helicopter may instead perform a bounded delivery and leave. They cannot be stopped by ground-only units but can be intercepted by anti-air or air-capable units.
- **Fixed-wing aircraft:** single-pass sorties, not permanently circling units. For ground-attack aircraft, select an enemy-side target point; fighter interception sorties may select a legal interception point on either half, to defend against an incoming sortie or helicopter. Show the planned route and bounded attack window before commitment. The aircraft enters from its own side, follows a visible route, executes one role-specific attack if a valid target exists, then leaves. Air defense can intercept the aircraft before it completes the attack. An intercepted or missed sortie is consumed, with no Supply refund. No damage to the HQ from fixed-wing sorties, including splash damage; eligible targets are enemy units and, for ground-attack aircraft only, Outposts. Fighter sorties target only eligible air units, never structures or ground units.
- **Defensive structures:** Outposts and HQ automatically fire at eligible ground and low-air targets in range. Their low-air defense is intentionally weaker than dedicated anti-air. They do not intercept fixed-wing sorties. Define this explicitly in target masks and card descriptions.

The player may deploy units inside an eligible deployment area on valid terrain, excluding existing structures, blocked terrain and overlapping enemy units. This allows defensive placement, reactionary counters, offensive support and pressure in the opposite lane. Friendly units should not permanently block each other or the bridge. Use predictable spacing, formations and local separation.

Targeting must be explicit, stable and legible. Units prioritize eligible targets based on their role, range and a deterministic tie-break. They should not repeatedly switch targets or walk away from a nearby enemy without a readable reason. The battlefield should reward tactical decisions, not exploits of pathfinding or targeting bugs.

### Fixed-wing aviation — a first-class competitive layer

Jets are essential to WARLINE's identity, not cosmetic versions of helicopters or generic damage spells. The player chooses a card, a legal target point and timing. Aircraft are visible physical 3D game objects during their bounded passes. Do not add a separate air currency, a manual dogfight mode, real-world flight dynamics or permanent air patrols in v1. The ground battle remains the primary objective game.

| Aviation role | Initial cards | Meaningful choice |
| --- | --- | --- |
| Affordable interception | Spitfire (3) | Longer, more forgiving intercept window, but slower arrival; good when an air threat will remain available. |
| Precise jet interception | MiG-21 (3) | Fast arrival, narrow single-target window and modest interception budget; cheap response with demanding timing. |
| Flexible jet interception | J 35B Draken (4) | Fast arrival and a more generous interception window or interception budget than MiG-21; costs more; no ground attack. |
| Area ground strike | Saab 37 Viggen (4) | One telegraphed area hit against clustered ground units; poor value against a single isolated cheap unit. |
| Single-target armor strike | A-10 Thunderbolt II (5) | One slower, focused strike on an eligible armored ground unit; vulnerable to air defense and wasted against dispersed cheap troops. |

These roles are authored game abstractions, not claims about the real aircraft's capabilities, doctrine or comparative performance. Tune the differences until each has a real reason to appear in an eight-card deck. If two interceptor cards cannot offer meaningful differences within a simple ruleset, do not manufacture complexity: delay the redundant gameplay card and keep its historical model on the collection roadmap.

**Sortie lifecycle:** `committed → public warning → entry → eligible attack/interception window → release or cancelled → exit → cleanup`. Start with a visible warning window of 1.5–2.5 seconds and validate it with touch playtests. Give the player clear feedback when an attack misses, is intercepted, is blocked by AA or lacks a target. Supply and card rotation occur exactly once at valid commitment. The warning must be public as soon as the command is accepted; the opposing player cannot be forced to react to a hidden instant strike. Only one offensive release or one interception attempt per sortie; any duplicate event is a bug. Interception before release cancels the attack; interception after release cannot retroactively undo a resolved hit. The defender can commit a fighter during the visible warning, subject to normal hand, Supply and legal placement rules. Resolve simultaneous release/interception through an explicit deterministic ordering (interception wins exact-tick ties in the initial hypothesis). A fighter facing a fighter does not create an infinite chain: each card has a bounded eligible window and can spend its single attack at most once. Show distinct ground target previews for strike cards and air target previews for interceptors. Use the same eligibility rules for bots and players.

Start with a fixed, readable entry/exit envelope and simple target selection: ground area strikes hit their marked legal area; precision strikes select one eligible enemy ground armor target in the marked area at the release tick, or miss; fighters select one eligible opposing air unit in their marked window using stable target priority. The preview explains the target type rather than promising a hit on a moving unit. The aircraft follows an authored, smoothly interpolated visual path; there is no real-world targeting or interception model. Helicopters remain persistent low-air pressure or bounded deliveries, as previously specified. Sorties cannot damage HQs, and fighters cannot damage any ground target. Aircraft alone must not be a viable way to win without ground pressure.

**Air counter loop:** unsupported armor invites gunships or an anti-armor strike; gunships and strike aircraft invite AA or interceptors; AA consumes Supply and can be punished by ground-focused pressure; dispersed or low-value ground units punish expensive air strikes. Protecting both lanes against air should be a choice with a resource cost, not a permanent invisible immunity or a mandatory air card in every deck. No fighter automatically beats another merely because it is a jet; response time, window, cost and legal target availability are the meaningful game differences.

### Combined arms and counterplay

Every card has a role, a target mask, a strength and an exploitable weakness. Counter relationships must be strong enough to matter, but not so absolute that a bad draw makes a match impossible to recover from.

| Unit category | Primary role | Typical weakness |
| --- | --- | --- |
| Rifle infantry | Cheap presence, defense and support | Armored units and area attacks |
| Anti-armor infantry | Affordable answer to armor | Light vehicles, area attacks and anti-infantry units |
| Light vehicles | Fast pressure, infantry suppression | Tanks and dedicated anti-armor |
| Tanks | Durable offensive pressure | Anti-armor units, gunships and resource-efficient counters |
| Artillery | Slow, long-range area pressure | Fast units and aircraft; vulnerable at close range |
| Anti-air | Protect other units from air attacks | Armor and ground-focused units |
| Helicopters | Mobile pressure from above; dedicated unarmed support deliveries | Dedicated anti-air and fighter sorties |
| Engineers | Limited mobile vehicle support | Fragile to infantry and ground pressure; capped repair output |
| Fixed-wing aircraft | Short, decisive strikes or air interception | Interception, mistimed deployment and inefficient targets |
| Ground emplacements | Efficient area denial and defensive counters | Artillery, flanking pressure and limited mobility |

The core differentiator is **combined-arms synergy across target layers**. A tank protected by an anti-air vehicle and supported by infantry should feel like a meaningful combination. A player who spends everything defending one lane should be vulnerable to pressure in the other. Do not add a separate synergy buff or hidden faction multiplier; let the interaction of understandable unit roles produce the depth.

Military authenticity governs the model, historical identity and recognizable behavior, not a balancing hierarchy. A modern unit is not automatically more powerful than an older unit. An expensive unit must have an appropriate advantage and trade-off; a cheap historical unit must remain useful throughout the life of the game. Competitive gameplay statistics are deliberately authored and tested abstractions.

### Four card categories and autonomous cooperation

Restore the original Wargame Royale brief's player-facing categories (Offensive, Defensive, Boosts, Strikes). Keep gameplay role/target masks as separate data fields. A category is a quick deck-building label, not a restriction on where a card can be played. Every card has one primary category, a clear role, cost, strong-against, weak-against and cooperation description; show advanced details on inspection rather than crowding the hand.

| Category | Purpose | Examples |
| --- | --- | --- |
| Offensive | Create pressure and advance autonomously | Rifle Section, Strv 121, Strf 9040, BMP-1, Mi-24, Apache, M109, Willys Jeep |
| Defensive | Stop threats and protect territory/pushes | Anti-armor Section, 6-pounder, M16, Gepard, Bunker, Vehicle Mines, Strv 103 |
| Boosts | Change the value of an existing commitment through a short bounded support effect | Covering Fire; future Smoke Screen candidate; Engineer and HKP 4 remain physical support units, not instant buffs |
| Strikes | Short, telegraphed sorties, including reactive air interception | Viggen, Draken, MiG-21, A-10, Spitfire |

Classify the remaining cards in data: Renault FT, T-34, Tiger I, Abrams, MG Section and HKP 4 as Offensive (HKP 4 is support-role), Engineer Section as Defensive (support-role). Role and category do not confer hidden multipliers.

**Autonomous cooperation:** units have predictable, bounded post-deployment behavior. Default movement and targeting must stay readable. A tank advances on its chosen lane, while nearby infantry and IFV support keep sensible spacing rather than stacking; a mobile AA unit can escort a nearby friendly armored unit in its existing lane, then resume its normal lane behavior if that unit disappears; infantry can occupy a nearby friendly empty bunker instead of advancing when the placement is clearly inside its assignment radius. Use visible cooperation hints and fixed, deterministic tie-breaking (nearest eligible unit, then stable ID); no manual movement orders, invisible synergy bonuses, global path changes, or units switching lanes unexpectedly. A support relationship must never make a counter impossible. Introduce the simplest spacing and escort behavior first; test bunker occupancy separately from the baseline bunker attack. Add dismount/delivery and capped repair after the first milestone, using existing BMP-1, HKP 4 and Engineer rules.

### Defensive and boost cards (new v0.6)

These three cards extend the 25 existing equipment cards to a 28-card content target. They also belong in the 12-card MVP. Each effect is an abstract game mechanic, not a model of real-world tactics.

| Card | Category | Supply | Prototype behavior / limitation |
| --- | --- | ---: | --- |
| Bunker | Defensive | 3 | Temporary deployable ground emplacement, with short-range ground-only fire and a visible lifetime. Slow armor and area strikes can punish static placement; infantry cannot cross through it. Start with a self-contained bunker, no external troop spawning. Test a bounded optional infantry occupancy mode later; never create extra free units. |
| Vehicle Mines | Defensive | 2 | A clearly visible, finite ground-vehicle-only area-denial game token. One bounded damage event then consumption, or visible expiry. It cannot affect infantry or air. Both players see the indicator. No placement on a bridge choke point if it would block all legal passage; no persistent stacking or hidden information. |
| Covering Fire | Boosts | 2 | Select a small legal friendly-side area; for an initial 3 seconds, eligible friendly ground units within it gain a modest, visible movement-speed boost (start at +20%). No damage, invulnerability, firing boost or stacking. Effects do not persist after expiry. Tune to ensure this is a situational timing tool, not mandatory. |

Use consistent visible previews, short card descriptions and explicit deterministic state. Non-personnel cards use distinct audio feedback and may use a unit-specific native-language acknowledgment if a documented service identity is assigned; do not invent a generic nationality for an abstract effect. Equipment/personnel VO requirements remain unchanged. Actual placement, damage, expiry, boost magnitude and escort tuning must be verified in the game.

### Initial unit roster

Preserve the following 25 equipment cards as the initial full equipment roster; the three defensive/boost cards above are additional, for a 28-card target. The Swedish examples deliberately exercise several historical collection pipelines (armor, aviation, maritime helicopters and engineering), but the global roster must remain international. The 28-card target is provisional production scope, not the MVP. Stage the remaining equipment after the 12-card core is playable, and validate distinctiveness before locking balance. These are starting designs, not locked historical specifications or final balance numbers. Nations indicate the reference equipment or unit identity, not faction allegiances in the arena. Preserve historically approved markings with a separate non-political team identification overlay.

| Unit | Nation / era | Supply | Role and gameplay identity |
| --- | --- | ---: | --- |
| Rifle Section | United Kingdom / WWI | 2 | Small infantry group; cheap defense and lane presence. |
| MG Section | Germany / WWI | 3 | Slow, ground-only infantry suppression; vulnerable to armor. |
| Renault FT | France / WWI | 3 | Compact, slow light tank; affordable armored pressure. |
| Willys Jeep | USA / WWII | 2 | Fast light vehicle; pressures lightly defended lanes and infantry. Fragile. |
| T-34 | Soviet Union / WWII | 4 | Balanced medium tank; dependable offensive backbone. |
| Tiger I | Germany / WWII | 6 | Slow, durable heavy tank; powerful but expensive and vulnerable to dedicated counters. |
| 6-pounder AT Gun | United Kingdom / WWII | 3 | Stationary anti-armor emplacement; strong against tanks, weak against infantry and air. |
| M16 Half-track | USA / WWII | 3 | Mobile anti-air support; can also engage infantry at reduced effectiveness. |
| Spitfire | United Kingdom / WWII | 3 | Air interception sortie; attacks eligible aircraft or helicopters along its pass. |
| BMP-1 | Soviet Union / Cold War | 4 | Light mechanized vehicle; deploys a small infantry group on its first ground engagement. |
| Strv 103 | Sweden / Cold War | 5 | Low-profile, ground-focused defensive tank; high frontal visual identity and deliberate movement. No hidden directional armor system in the first version. |
| M109 | USA / Cold War | 5 | Long-range ground area damage; slow firing, fragile under close pressure. |
| Gepard | Germany / Cold War | 4 | Dedicated mobile anti-air; more specialized and effective against air than the M16. |
| Mi-24 Hind | Soviet Union / Cold War | 5 | Durable persistent gunship; effective against infantry and light ground units. |
| Saab 37 Viggen | Sweden / Cold War | 4 | Fast ground attack sortie; one telegraphed area strike, vulnerable to interception. |
| Strf 9040 | Sweden / post-Cold War | 4 | Tracked infantry fighting vehicle; mobile anti-light-vehicle and infantry support, distinct from the BMP-1 troop-release mechanic. Initial tuning hypothesis. |
| Strv 121 (Leopard 2A4) | Sweden / post-Cold War | 5 | Medium-cost versatile main battle tank; trades the durability of heavy six-Supply tanks for a more flexible deployment cost. Initial tuning hypothesis. |
| Anti-armor Section | France / modern | 3 | Small infantry team with strong single-target anti-armor attacks; fragile. |
| M1A2 Abrams | USA / modern | 6 | Heavy breakthrough tank; more mobile but less durable in game than the Tiger I to create a different role. |
| AH-64 Apache | USA / modern | 5 | Persistent anti-armor attack helicopter; strong against individual ground targets, vulnerable to anti-air. |
| J 35B Draken | Sweden / Cold War | 4 | Fast air-interception sortie with a different cost and timing trade-off from Spitfire; F 18 edition is the reference identity. |
| HKP 4 Boeing Vertol | Sweden / Cold War | 4 | Unarmed support helicopter; delivers one small support infantry group at a legal marked friendly-side drop point, then departs. Can be intercepted before delivery. No ground-attack capability is invented for the historical aircraft. |
| Engineer Section | Sweden / Cold War | 3 | Small, fragile support infantry group; periodically restores a capped amount of HP to a nearby friendly damaged ground vehicle. No resurrection, structure healing, stacking or real engineering simulation. Ing 1 is the reference identity. |
| MiG-21 | Soviet Union / Cold War | 3 | Fast, precise single-target air interception sortie with a narrow window; trades flexibility for low cost. Research a documented variant and service edition before asset lock. |
| A-10 Thunderbolt II | USA / modern-era collection | 5 | Focused single-target anti-armor sortie; slower commitment and vulnerable to interception; no HQ damage, no persistent strafing or area damage. Research the exact historical variant and dated edition. |

Use documented historical equipment as model and identity references. Do not translate real-world armor, ranges, rates of fire or technical specifications directly into gameplay stats. Extend the playable roster with meaningful new roles or balanced sidegrades; extend the collection independently with authentic variants and identities that do not require new gameplay cards.

Every equipment card needs a readable 3D model, card portrait, name, nation, era, Supply cost, short role description and explicit information about what it can target. Utility cards instead require a clear effect portrait and accurate category/target description; historical metadata is supplied only where applicable. Data-driven definitions should include movement speed, HP, damage, attack interval, range, damage type, target mask, deployment rules and special behavior. Keep the final unit stats in a separate balance data file and document the intended role of each card.

### Support roles: additional prototype rules

The new Draken, HKP 4 and Engineer Section are provisional gameplay designs rather than historical capabilities. Give the Draken the same basic sortie rules and counter windows as other aircraft, without real-world flight or weapons simulation. The HKP 4 has a telegraphed landing/delivery event and a strictly bounded, predictable delivery reward. The Engineer Section's repair effect is a visible game abstraction, capped per target and balanced against its Supply cost; it cannot repeatedly restore the same damage indefinitely or repair another engineer. The two support cards must have distinct roles and clear counters. If the support mechanics are not enjoyable, revise their gameplay while preserving the collected equipment identity. No bridge bypass, new lane, or additional resource currency is required for the first release.

### Competitive role architecture — role chart (v0.6)

Design around **jobs**, not historical equipment prestige. A gameplay card is a job with a price, a clear target layer, a strength and an opportunity cost. A historical edition is a collectible expression of that job. Different eras and nations can fill comparable jobs; different gameplay cards must have distinct reasons to exist. Do not make a modern card a strict upgrade of an older card.

| Role family | Player's question | Equipment cards (25) | Primary target / weakness | Recognizable card icon |
| --- | --- | --- | --- | --- |
| Infantry presence | How do I defend cheaply or screen a push? | Rifle Section (2) | Ground infantry/support; weak vs suppression and area damage | Infantry |
| Infantry suppression / fast pressure | How do I punish fragile troops or an unattended lane? | MG Section (3), Willys Jeep (2), BMP-1 (4), Strf 9040 (4) | Ground infantry/light units; weak vs armor or appropriate air | Machine gun / light vehicle |
| Armored pressure | How do I hold or break a lane? | Renault FT (3), T-34 (4), Strv 103 (5), Strv 121 (5), Tiger I (6), M1A2 Abrams (6) | Ground; weak vs dedicated AT and anti-armor air | Tank |
| Anti-armor | How do I punish an expensive tank without matching its price? | 6-pounder AT Gun (3), Anti-armor Section (3) | Ground armor; weak vs infantry suppression or area pressure | Anti-armor |
| Area damage | How do I punish a clustered or stationary defense? | M109 (5), Saab 37 Viggen (4) | Ground area targets; M109 weak vs close pressure, Viggen weak vs interception | Artillery / strike |
| Precision air strike | How do I punish one expensive exposed armored unit without a persistent gunship? | A-10 (5) | Single armored ground target; weak vs interception, AA and low-value targets | Precision strike |
| Ground-based air defense | How do I make a ground push safe from air? | M16 Half-track (3), Gepard (4) | Low air and sorties; weak vs ground pressure; M16 has limited infantry utility | Anti-air |
| Persistent gunships | How do I exploit missing air defense? | Mi-24 Hind (5), AH-64 Apache (5) | Hind: infantry/light ground; Apache: armored ground. Both weak vs AA/fighters | Helicopter |
| Air interception | How do I react to an aerial threat immediately? | Spitfire (3), MiG-21 (3), J 35B Draken (4) | Enemy air; arrival timing, intercept window, budget and target availability limit value | Fighter |
| Support | How do I save or reinforce a committed push? | Engineer Section (3), HKP 4 Boeing Vertol (4) | Friendly support; weak or absent direct damage; vulnerable to disruption | Support / transport |

Use role and target-layer icons consistently in cards, deck builder, training and contextual placement feedback. A unit's precise name matters for collectors; its job must be recognizable even to a player unfamiliar with military equipment. A livery never changes these icons or rules.

**Additional utility roles:** Bunker (3) provides stationary ground defense; Vehicle Mines (2) provides visible one-shot anti-vehicle denial; Covering Fire (2) provides short friendly ground movement assistance. Use the defensive/boost icons and explicitly communicate expiry/consumption. These are separate tactical tools, not new equipment eras.

### Rock-paper-scissors architecture and counter matrix (v0.6)

The primary loop is **armor beats light vehicles/suppression; dedicated anti-armor beats armor; light vehicles/suppression beat exposed anti-armor infantry; infantry pressures exposed support.** The air layer crosses this loop: persistent attack helicopters punish unsupported ground units; ground AA and fighter sorties punish exposed helicopters; ground pressure and area damage punish isolated ground AA. Area damage punishes clustering; spreading units, cheap rotation and opposite-lane pressure punish inefficient area attacks. This is a deliberately bounded game abstraction, not a real-world combat model.

- **Hard counter (H):** a specific, readable response expected to neutralize an exposed threat reliably at comparable or lower Supply in a reference scenario. It does not imply guaranteed success at every position or timing.
- **Soft counter (S):** creates a favorable interaction given placement, timing, support, or opportunity cost; may not win a direct duel. A soft answer can be the right response when the hard counter is out of hand.
- **No-target interaction:** an incompatible target mask, not a damage reduction. Ground-only units cannot hit aircraft or helicopters. Dedicated fighters cannot shoot ground targets. Air is never invulnerable to every response.
- **Supply trade:** compare the cost of the deployed threat with the response plus its actual outcome. A cheap unit that dies and only scratches an expensive unit has not generated a positive trade. Evaluate surviving value, objective damage and tempo in addition to cost. No hidden faction bonuses or era multipliers.

The following 28-card matrix (25 equipment cards and three utility cards) is the initial test contract. `H` and `S` are intended outcomes, **not measured results**. A listed matchup assumes the target is exposed and eligible, the answer is available and deployed in the legal response window. Where a threat is cheaper than an answer, the answer is generally a soft counter unless it can predictably neutralize multiple targets or retain meaningful value. Fixed-wing and support interactions are scenario tests rather than isolated duels.

| Card | Supply | Intended favorable targets (H/S) | Opponent's intended answers (H/S) | Decision / mistake to punish |
| --- | ---: | --- | --- | --- |
| Rifle Section | 2 | H: exposed Anti-armor Section, Engineer or 6-pounder crew when reached | H: MG Section against groups (test); S: Willys Jeep, Strf 9040, Hind | Cheap pressure/screen; don't bunch troops or expect rifles to defeat a tank |
| MG Section | 3 | H: clustered Rifle/Anti-armor Sections; S: Engineer, exposed gun crew | H: Renault FT; S: T-34, M109, Hind | Hold a lane; poor commitment into armor |
| Renault FT | 3 | H: MG Section; S: Willys Jeep, Rifle Section | H: 6-pounder, Anti-armor Section; S: T-34, Apache | Affordable slow armor; don't treat it as a heavy duelist |
| Willys Jeep | 2 | H: exposed Anti-armor Section/Engineer; S: Rifle Section, vulnerable isolated M109 | S: Renault FT, a tank-supported lane, Strf 9040, MG Section | Fast cheap pressure; loses value if sent into defended armor |
| T-34 | 4 | H: Strf 9040, Gepard, BMP-1 vehicle component; S: M16, Renault FT, Jeep | H: 6-pounder, Anti-armor Section; S: Apache, Strv 103 | Balanced armor; don't commit unsupported into AT |
| Tiger I | 6 | S: T-34/Strv 121 in an isolated duel, light armor, Outpost pressure; H/S to test: Abrams in a sustained duel at equal cost | H/S to test: 6-pounder or Anti-armor Section in prepared defense; H: Apache when exposed; S: cheap opposite-lane pressure | Slow high-durability commitment; punish overinvestment in one lane |
| 6-pounder AT Gun | 3 | H: Renault FT, T-34, Strv 121, Strf 9040; H/S to test: Tiger I or Abrams depending on placement | H: Rifle Section, Willys Jeep if reaching exposed crew; S: M109, Viggen, Hind | Strong stationary AT; cannot advance, vulnerable when unsupported |
| M16 Half-track | 3 | H: exposed Hind/Apache, HKP 4 before delivery with a sufficient response window; S: fighter/strike interception, infantry suppression | S: T-34, Anti-armor Section, M109 | Affordable flexible AA; don't expect dedicated anti-tank performance |
| Spitfire | 3 | H: exposed persistent helicopters or HKP 4 before delivery in its intercept window; S: fixed-wing sorties | H/S to test: M16 interception if window permits; S: Gepard, Draken, bait/no target | Lower-cost, more forgiving pass; mistiming wastes the sortie |
| BMP-1 | 4 | S: exposed Anti-armor Section if dismount occurs in time, Rifle/MG groups through troop release | H: 6-pounder, Anti-armor Section when they fire before dismount; S: T-34, M109 on clustered dismounts | One bounded troop release; no repeat spawn, vulnerable to early loss |
| Strv 103 | 5 | S: T-34 or light armor when already established at its defensive position; H/S to test: comparable heavy armor in sustained defense | H: Anti-armor Section/6-pounder when eligible and exposed, Apache; S: opposite-lane pressure | Deliberate defensive armor; stop-to-aim behavior, slower advance, no directional armor simulation |
| M109 | 5 | H: costly clustered infantry or combined stationary defenses (not one cheap rifle); S: static AT/AA, engineers | S: fast pressure with Jeep when undefended, Viggen, Apache | Area value, not guaranteed single-target profit; bad against dispersed cheap units |
| Gepard | 4 | H: exposed Hind/Apache; H: HKP 4 before its delivery if in range; S: interception of sorties | H: T-34 or Anti-armor Section when ground threat can engage; S: M109 | Dedicated wider/more reliable game air-defense coverage; weak ground contribution |
| Mi-24 Hind | 5 | H: clustered infantry/light-vehicle pressure at comparable total cost; S: BMP-1, exposed M109 | H: M16, Gepard, Spitfire, Draken; H/S to test: MiG-21 | Persistent anti-light-ground presence; not also the strongest anti-heavy-armor helicopter |
| Saab 37 Viggen | 4 | H: costly clustered ground force if uncontested; S: exposed stationary defenses, Outposts | H/S to test: well-timed Gepard interception; S: M16, Spitfire, Draken, MiG-21, spreading units | One telegraphed area strike; no HQ damage, a miss/interception consumes the card |
| Strf 9040 | 4 | H: BMP-1 or valuable infantry/light-vehicle groups if enough retained value; S: MG, Anti-armor Section | H: 6-pounder, Anti-armor Section under favorable timing; S: T-34, Hind/Apache | Sustained infantry/light-vehicle suppression, no bonus dismount |
| Strv 121 | 5 | H/S to test: exposed comparable-cost armor; S: M16, Gepard, T-34 and lighter armor | H: 6-pounder, Anti-armor Section, Apache | Responsive medium-cost armored push anchor; less durable than Tiger, not a universal counter |
| Anti-armor Section | 3 | H: Renault FT, T-34, Strv 121, Strf 9040, Strv 103, Gepard; H/S to test: Tiger I, Abrams | H: Willys Jeep or Rifle Section against exposed troops; S: MG, Strf 9040, Hind, area damage | Cheap single-target AT; protect it rather than exposing it to suppression |
| M1A2 Abrams | 6 | H/S to test: Tiger in a time-limited tempo scenario at equal cost; S: medium/light ground armor, fast objective pressure | H/S to test: 6-pounder, Anti-armor Section under appropriate response; H: Apache when exposed; S: opposite-lane pressure | Faster expensive breakthrough vs Tiger's durability; can be punished for unsupported speed |
| AH-64 Apache | 5 | H: exposed Strv 103/Strv 121/Tiger/Abrams (test); S: T-34, isolated lighter vehicles | H: M16, Gepard, Spitfire, Draken; H/S to test: MiG-21 | Persistent anti-armor specialist, inefficient versus cheap scattered troops |
| J 35B Draken | 4 | H: exposed 5-Supply persistent helicopters, HKP 4 before delivery; S: timely interception of incoming sorties | H/S to test: M16/Gepard interception when eligible; S: Spitfire, mistiming/no target | Higher-cost fast-response short attack window; Spitfire retains value with a cheaper, longer pass; MiG-21 provides a cheaper, narrower fast response |
| HKP 4 Boeing Vertol | 4 | S: timely reinforcement at legal friendly drop point; no direct enemy damage | H: M16, Gepard or fighter if intercepted before drop; S: MG/IFV against delivered infantry | Bounded rapid delivery, leaves afterward; no attack, no bypass of deployment rules, no free value |
| Engineer Section | 3 | S: preserve a damaged vehicle's remaining value; no primary offensive target | H: Rifle Section, Jeep against exposed support; S: MG, Hind, M109 | Visible capped repair; no stacking, structure repair, infinite sustain or resurrection |
| MiG-21 | 3 | H/S to test: exposed 4–5-Supply sortie or persistent helicopter within its narrow window; S: opposing fighter with an eligible window | H/S to test: M16 at comparable cost; S: Gepard, opposing interceptors, missed timing/no valid target | Low-cost fast intercept, narrow window; do not play early against a threat that will arrive later |
| A-10 Thunderbolt II | 5 | H/S to test: exposed 6-Supply Tiger or Abrams; S: Strv 121, Strv 103, other valuable ground armor | H/S to test: well-timed 3–4-Supply AA or fighters before release; S: cheap dispersed units, target unavailable | One focused hit; punish unsupported heavy armor, not infantry or every stationary target |
| Bunker | 3 | S: cheap ground infantry/light pressure when placed in time | S: tank pressure, artillery, Viggen and pressure in the other lane | Stationary bounded value; do not spend it in an empty lane or rely on it for air defense |
| Vehicle Mines | 2 | H/S to test: eligible exposed expensive vehicle crossing the marked area; S: forces lane choice | S: infantry, air, delay/avoidance, cheap vehicle if the trade is favorable | Visible, finite denial; no hidden traps or unlimited bridge lock |
| Covering Fire | 2 | S: speeds a meaningful timed friendly ground advance | S: defend the destination with a legal counter, wait out the effect, punish the other lane | Situational timing, not a direct duelist; no damage or guaranteed value |

**Notes on cost asymmetry:** a higher-cost unit is ordinarily a soft answer to a single cheaper unit even if it wins the duel. MG versus multiple rifle groups may qualify as a hard answer when it neutralizes comparable total Supply. H/S denotes a deliberately unresolved matchup hypothesis, not a third hidden counter type. Where the named matchup does not meet that test, downgrade it to soft. A role advantage alone never justifies a hard label. Review each directional matchup independently; mirrored results must not contradict each other. Examples: the T-34 is a soft answer to an M16 that is deployed only for air defense, even if it wins the direct engagement, because spending extra Supply may be the wrong play. A cheaper exposed troop group and a protected troop group are different scenarios. Do not implement hidden bonus rules solely to force this table to pass.

#### Make the counter decisions interesting

1. **Pressure vs reaction.** The attacker chooses the lane and initiates a commitment; the defender can obtain value with a cheaper correct answer, but must have that answer in hand, enough Supply and enough time. The attacker can exploit rotation and threaten the other lane. A response should not be free or instantaneous.
2. **Readable window.** Air entry, target eligibility, artillery warning and special actions have visible cues. Prototype a 1.5–2.5 second warning/response window for incoming aircraft, then tune against touch latency and observed player comprehension. Persistent helicopters create a longer response opportunity. Never rely on hearing the native-language VO to react.
3. **No stat cliffs.** Use explicit target masks and authored game damage profiles; a hard counter gets its strength from cost, role, reach and damage behavior, not an unexplained universal damage multiplier. Avoid a complex armor-penetration model, hidden cover, morale, ammunition, fuel, manual target switching or real-world weapon calculations in v1. Any later terrain modifier must be visibly telegraphed and tested on its own merits.
4. **Natural combined arms.** Tanks with AA have an answer to air; infantry can protect an AT emplacement from exposed attackers; artillery can punish a stationary concentration. These are visible interactions, not an automatic synergy buff. Players may counter a combined push with combinations or by contesting the other lane. Do not make a single unbeatable expensive stack.
5. **All eras stay useful.** Tiger's game role is durability, Abrams' tempo, Strv 103's deliberate defensive posture, Strv 121's flexible cost and T-34's efficient rotation. Spitfire's lower cost/longer pass and MiG-21's fast but narrower window must offer reasons to choose them over Draken's more flexible, higher-cost jet interception. A-10 and Viggen must reward different ground target profiles. If a pair cannot be differentiated without excessive special rules, combine the gameplay card or delay one variant while retaining it as a collectible where compatible.

#### Prototype scenario suite and balancing loop

First build a headless matchup harness and then the following **12-card MVP**, using temporary distinct silhouettes before the visual slice. This deliberately recovers defensive and boost play from the original brief and includes both persistent helicopter and fixed-wing aviation. Do not implement the other 16 equipment cards until the MVP passes its gate. All 28 cards remain the full initial content target, subject to testing.

| MVP card | Category | Supply | Job |
| --- | --- | ---: | --- |
| Strv 121 | Offensive | 5 | Armored push anchor |
| Strf 9040 | Offensive | 4 | Anti-infantry / light vehicle support |
| Rifle Section | Offensive | 2 | Cheap presence and screen |
| Anti-armor Section | Defensive | 3 | Efficient armor counter |
| Bunker | Defensive | 3 | Stationary ground defense |
| Vehicle Mines | Defensive | 2 | Visible anti-vehicle denial |
| Gepard | Defensive | 4 | Ground air defense |
| Mi-24 Hind | Offensive | 5 | Persistent anti-light-ground gunship |
| AJ 37 Viggen | Strikes | 4 | One telegraphed area strike |
| J 35B Draken | Strikes | 4 | Interception sortie |
| Covering Fire | Boosts | 2 | Bounded ground advance boost |
| Willys Jeep | Offensive | 2 | Fast inexpensive lane pressure |

Use these two initial legal eight-card decks (prototype hypotheses):

- **Combined Arms:** Strv 121, Strf 9040, Rifle Section, Anti-armor Section, Gepard, Hind, Viggen, Covering Fire.
- **Counter & Tempo:** Strv 121, Rifle Section, Anti-armor Section, Bunker, Vehicle Mines, Gepard, Draken, Willys Jeep.

Both have explicit ground and air answers. The test harness can force hand states, but real matches obey normal rotation. Add at least one mirror scenario and multiple seeded deck orders. First validate these MVP-specific tests, which do not require unimplemented cards:

| MVP test | Required observable outcome |
| --- | --- |
| M01 — Core armor trade | A timely Anti-armor Section (3) can punish unsupported Strv 121 (5); armored player can protect it or pressure the other lane. |
| M02 — Reverse answer | Strf 9040 or a well-timed cheap Rifle/Jeep deployment can punish exposed AT infantry; test cost and surviving value. |
| M03 — Air triangle | Hind punishes exposed infantry/light units; Gepard and Draken can answer it; ground pressure can punish an isolated Gepard. |
| M04 — Jet timing | Viggen can hit a costly cluster, but a timely Draken or Gepard can prevent the attack; a late response cannot undo it. |
| M05 — Cooperation | Strv 121 + infantry/IFV + Gepard is stronger in relevant matchups but commits substantial Supply and leaves other responses available. |
| M06 — Defensive utility | Bunker and mines provide bounded defensive value without creating permanent deadlocks. Mine zone is public, expires or is consumed, and cannot affect infantry or air. |
| M07 — Boost timing | Covering Fire gives a visible temporary opportunity when used with a meaningful push, and little value on an empty lane. Verify expiry/no stacking. |
| M08 — Two-lane pressure | Defender cannot always cover both lanes; rotation and economical responses offer recovery, not inevitable loss from one bad draw. |
| M09 — Fairness & match lifecycle | Mirrored commands produce mirrored results; complete matches, invalid placement, overtime, simultaneous destruction, rematch and no unauthorized deployment all pass. |
| M10 — Mobile readability | At actual phone size, a new player distinguishes infantry, tank, IFV, AA, helicopter and jet, identifies ownership and predicts key counters without audio. |

Once M01–M10 pass or are explicitly revised based on evidence, expand to the full-roster T01–T16 suite below. The earlier scenario table is retained for later content validation, not a requirement to build those cards in milestone 1.


| Test | Setup (in-game only) | Expected design outcome |
| --- | --- | --- |
| T01 — Cheap answer | Enemy T-34 (4) into a legal exposed lane; deploy 6-pounder (3) in time | Counter neutralizes the tank, produces a favorable trade and has a readable follow-up vulnerability |
| T02 — Reverse answer | 6-pounder (3) exposed; Rifle Section (2) or Jeep (2) approaches | Cheap pressure punishes unprotected stationary AT; a tank is not the only response |
| T03 — Air punish | Heavy armor committed with no AA; Apache when the full roster is present, or Hind vs light push in the core | Air creates meaningful pressure; defender has time and legal options to respond |
| T04 — Air answer | Hind (5) exposed; M16 (3) or fighter (3) available and deployed within window | Correct answer is visibly valuable, not an automatic kill outside range/window |
| T05 — Combined push | T-34 + M16 (7) versus an air-only answer, then versus varied ground/air responses | AA protection matters; combo can be defeated by other responses, and costs a significant commitment |
| T06 — Cluster punishment | Two or more infantry/support cards clustered versus M109 (5) or Viggen (4); repeat with dispersed units | Area attacks reward timing and grouping mistakes, not blind placement |
| T07 — Rotation and lanes | Defender uses AA and AT; attacker changes lane or cycles while defender recovers | Counter timing, available cards and Supply create different decisions without hidden information cheats |
| T08 — Historical sidegrades | Tiger vs Abrams and Spitfire vs Draken in varied legal situations | Neither card is strictly superior in all useful scenarios; at least one clear use case for each |
| T09 — Support | HKP 4 delivery intercepted vs completed; Engineer with damaged vs undamaged vehicles | Payoff is bounded and legible; idle/poorly protected support is punishable |
| T10 — Mirror fairness | Both sides deploy the same gameplay card with different liveries on mirrored positions | Identical simulation outcomes; both sides remain visually identifiable |
| T11 — Bad hand | No ideal counter in the current four cards; legal softer answers/rotation available | Player has a meaningful recovery path rather than losing inevitably to draw order |
| T12 — Objective pressure | Expensive units fight near an Outpost vs a legal cheaper answer and an opposite-lane threat | Evaluate objective damage and tempo, not only unit survival |
| T13 — Jet response window | Incoming Viggen (4); defender plays Draken (4) or M16 (3) at early, valid and late response times, including simultaneous release/intercept | A timely response can cancel the strike; late responses cannot undo damage; the UI explains each result. |
| T14 — Strike specialization | A-10 (5) vs exposed Tiger (6); compare Viggen (4) against an equivalent clustered ground force, then reverse both targets | Each strike has a distinct attractive target profile; neither is a universal answer. Cheap or dispersed units deny value. |
| T15 — Interceptor sidegrades | Spitfire (3), MiG-21 (3), Draken (4), against persistent helicopter, imminent strike and no eligible target; repeat once all are available | Each retained card has at least one understandable niche; missing a window spends the card; no jet tier hierarchy. |
| T16 — Air abuse and readability | Two consecutive legal strikes, fighter-vs-fighter and mirrored air commitments in both lanes; repeat with muted audio and at phone size | No HQ damage, duplicate hit or infinite intercept chain; no permanent air presence; both players can identify warning, response, impact and exit. |

Record scenario ID, seed, balance version, deck/hand, legal placements, timing, Supply spent, damage to units/objectives, surviving unit state and actual result. For baseline tests, isolate the duel from structure damage, then repeat in real lanes with structure support and representative timing offsets. Test both sides and multiple deployment timings. A counter matrix cell is marked `unverified`, `pass`, `fail` or `conditional` in `docs/BALANCE.md`, with evidence. The test harness must not substitute for real matches or a human understanding of the decisions.

Initial quantitative **hypotheses**, not success claims: an exposed 4-Supply armor threat answered by a 3-Supply AT card should usually produce a positive response in a controlled legal window (start with a 70–85% favorable-trade target across a defined mix of plausible timing/placement scenarios, not a randomized fake probability for a deterministic duel). An isolated 5-Supply gunship should be punishable by 3–4 Supply of dedicated AA if the defender responds in time. No single card should be a dominant answer across all tested roles. Log every test's scenario distribution and sample size before drawing conclusions.

Human playtest gate: observe at least 6–10 people unfamiliar with the game through several short matches once the core is playable. Ask what they expected before a counter, what they think happened and what they would change next time; do not teach the answer mid-test. Initial targets: at least 80% can identify why they lost the deliberately taught basic armor/AT and air/AA interactions after training; most can name a different response without prompting; testers demonstrate pressure in both lanes and purposeful use of at least two distinct deck styles. Treat small-sample results as directional. Gather replay evidence, not just self-reported fun. Bots may flag repeated dominant strategies; they cannot establish fun or commercial retention. If a core counter is unreadable, adjust silhouette, target feedback, timing or the game rule before tuning raw stats. If a core decision is boring, change the design rather than polishing the animation.

#### Example full-roster decks (eight unique cards)

These are experimental starting points, not ranked recommendations. No mandatory role slots in v1, but starter decks should warn if they omit a reliable air or armor answer.

| Deck | Cards | Avg. Supply | Game plan / vulnerability |
| --- | --- | ---: | --- |
| Combined Arms | Rifle (2), Jeep (2), T-34 (4), 6-pounder (3), M16 (3), Hind (5), Viggen (4), Strf 9040 (4) | 3.38 | Flexible pressure and cheap answers; avoid wasting air into prepared AA |
| Armored Pressure | Rifle (2), Tiger (6), T-34 (4), Anti-armor (3), Gepard (4), Engineer (3), Jeep (2), Spitfire (3) | 3.38 | Protect costly ground commitment; vulnerable to separated pressure and area damage if clustered |
| Air Pressure | Rifle (2), Jeep (2), Anti-armor (3), M16 (3), Apache (5), Hind (5), Draken (4), Viggen (4) | 3.50 | Force air-defense responses and change timing; weak if committing several costly air cards into protected lanes |
| Jet-supported armor | Rifle (2), Jeep (2), T-34 (4), Anti-armor (3), M16 (3), Tiger (6), MiG-21 (3), A-10 (5) | 3.50 | Pressure on the ground, cheap interception and focused punishment of expensive unsupported armor; limited area damage |

The core prototype must use the two legal eight-card decks from the 12-card MVP above. Log them with the balance version. Expand the roster only after the core is worth playing repeatedly.

### Deck building and progression

Allow players to mix any nation and era. Offer several well-constructed starter decks, such as Combined Arms, Armored Push and Air Superiority. The default deck must include an accessible anti-air answer and ground counters. Provide a deck summary showing average Supply cost, role coverage and a warning when a deck has no reliable anti-air or anti-armor response. Warnings are educational, not mandatory composition rules.

All 28 initial cards (25 equipment, three utility) should be available from the beginning in the first complete release so that the player can experiment and meaningful balance testing is possible. Save deck choices, completed tutorials, settings and local match history. Do not implement pay-to-win upgrades, purchasable combat power, loot boxes or arbitrary waiting periods.

Future progression may introduce cosmetic unlocks, mastery challenges, collection goals, competitive ranking and new cards. Preserve equal card power in competitive play. Build the basic historical collection and cosmetic selection pipeline in the first version; defer a full economy, monetization, live events and online ranked play until core combat is validated.

### Deferred experiments from the original brief

The original slide 3 specified captureable powerups that award extra tickets, rather than a permanent capture-point victory mode. If baseline two-lane pressure lacks a reason to commit to the center, test a small visible one-time Supply pickup placed exactly on the neutral midpoint of a crossing or mirrored equally across both crossings. Start with +1 Supply, no permanent income; both players must have equal access. Compare with baseline for snowballing, forced first moves, readability and match outcomes. Remove if it distracts from outposts/HQ or disproportionately rewards the leading player. No capture rings in V01 or the baseline.

The original slide 4 also proposed rank increasing stats AND Ticket cost. Preserve as a future deck-building experiment, not an upgrade system for the MVP. If tested, offer sidegrades at fair prices to all testers without purchases, with no hidden power or rank stat advantage in ranked play. Cosmetic mastery remains preferred. The original all-three-positions victory is a comparison hypothesis; use the v0.5 HQ/Outpost/overtime rules in the baseline and only test alternative victory rules if match pacing requires it.

Other candidates from slide 5: foxholes, barbed wire, defensive riflemen, MANPADS, SAM, smoke/stealth, and additional strike types. These are not commitments. Keep jet sorties and their counter windows explicit; do not add real-world ordnance or detailed military simulation. Paid artillery reloads, terrain modifiers and unbounded free spawns are deferred; the first game is simple and predictable. Add candidates only when they solve an observed gameplay gap.

### Historical collection and identity — THE FIELD MUSEUM

The collection is a first-class product pillar, not a skin shop added after the game is finished. Make the player want to discover, inspect, own, personalize and deploy historically meaningful equipment. The same collection should support a military veteran, a history enthusiast, a scale-model collector and a competitive player.

**Authentic outside. Competitive inside.** Separate what a unit looks like, what historical identity it represents and how it plays.

| Layer | Definition | Competitive effect |
| --- | --- | --- |
| Gameplay card | The actual playable role, Supply cost, stats, targets and behavior. | Yes; independently balanced. |
| Equipment family and model | The real equipment family and exact physical variant (e.g. Leopard 2 family, Swedish Strv 121). | Only when deliberately assigned a distinct balanced gameplay card. |
| Historical edition | A documented nation, regiment/brigade, squadron, period or historically identified configuration, including livery, markings and uniform. | None for editions of the same card. |
| Individual machine | A named or numbered vehicle or aircraft with a publicly documented historical identity. | None; collectible prestige only. |
| Player mastery | Skill and achievements with a gameplay card, independent of cosmetic ownership. | Recognition, not extra power. |

A physical model variant with important gameplay-visible changes must not masquerade as another card's cosmetic. Give it a distinct card only when it has a clear and independently balanced gameplay purpose. Minor historically accurate model or material differences may share a gameplay card, provided they preserve recognition, gameplay collision, targetability and timing. Multiple editions of one gameplay card cannot be used to circumvent the deck's duplicate-card rule.

#### Authenticity at the level of a real military unit

Research and preserve exact period-appropriate details where supported by public documentation:

- Country, service branch, equipment designation and model year or documented service period.
- Regiment, brigade, battalion, company or squadron where verifiable; distinguish an administrative regiment from a field formation when relevant.
- Camouflage pattern, paint colors, national markings, tactical numbers, squadron codes, period-specific equipment, unit patches, helmets and uniforms.
- Distinct physical configurations, historically accurate accessories, readable silhouettes and visual differences between variants.
- Optional documented individual machines, historic nicknames and registration numbers. Never invent a real vehicle's identity or claim that a plausible recreation represents a verified individual.

Each edition must have a historical dossier: a concise description, date range, attribution, evidence links, reference images and approval status. Use an evidence classification such as `documented`, `historically_inspired` or `unverified`; show an authentic historical label only when the exact claim is supported. Preserve uncertainty when references disagree. A historically inspired edition may be released only with a clear label distinguishing it from an authenticated edition. Do not ask for sensitive or non-public information about current military units or individuals. Respect rights and restrictions around museum images, protected insignia and extremist symbols; authentic context does not require unrestricted display of every marking.

#### First collection pilot — P 10, Södermanlands regemente

A former conscript from Strängnäs should be able to recognize equipment from the regiment and era they remember. This is the quality benchmark for future collections, not a restriction on deck composition.

- **Strv 121 (Leopard 2A4), P 10 / Strängnäs, mid-1990s to early 2000s:** publicly documented allocation and delivery beginning in 1995. Research precise paint patterns, numbers and markings for a specific dated reference before locking the edition.
- **Strf 9040 (CV90), P 10 / Strängnäs, early 2000s:** the association is documented in a 2004 service publication and a public accident investigation referring to a P 10 Strf 9040 in 2005. Confirm the exact model suffix, configuration, uniform and markings from dated visual references; do not infer them from the regiment affiliation alone.
- **Future candidates, not approved for production:** other period-correct vehicles and infantry from the regiment or associated formations. Verify equipment and dates independently; do not assume that a Swedish tank belonged to P 10 simply because it served elsewhere in Sweden.

Initial historical source leads (verify exact visual details separately):

- [Södermanlands regemente — regimental history](https://p10.se/regementets-historia/)
- [Flygvapennytt 1994:1 — contemporary allocation of Strv 121 to P 10](https://www.aef.se/Flygvapnet/Tidskrifter/FV_Nytt/Flygvapennytt_1994-1.pdf), p. 30 in PDF.
- [Hans Högman — Södermanlands regemente, including 1995 Strv 121 delivery](https://www.hhogman.se/allmanna-varnplikten-soderml-reg.htm)
- [Insats & Försvar 1:2004 — P 10 exercise including Strf 90](https://gg-kamratforening.se/ovrigt/2004%20iof_1.pdf), p. 36.
- [Swedish Accident Investigation Authority, RM 2007:05](https://shk.se/download/18.2d6f089b18faca29dc81a568/1698926602255/rm2007_05.pdf), p. 29 in PDF — explicitly identifies a P 10 Strf 9040 in March 2005.

Use the pilot to establish the repeatable process for future regiments, armored formations, infantry units, aviation squadrons and nations. Do not label Strv 122 as the P 10 Leopard on the basis of its generic Swedish service alone.

#### Swedish reference collections — P 10, F 18, Berga and Ing 1

Sweden is a deliberately deep reference collection for the first implementation, not the game's national theme. Use these four formations to prove the system across branches, equipment families and time periods. All remain part of the same mixed international deck ecosystem; never introduce a Swedish faction bonus.

| Formation | Historical equipment / identity to research | Initial production scope |
| --- | --- | --- |
| P 10 — Södermanlands regemente, Strängnäs | Strv 121, Strf 9040, period uniforms and verified vehicle numbers | Two equipment editions as defined above. |
| F 18 — Kungliga Södertörns flygflottilj, Tullinge (1946–1974 fighter wing) | J 22, J 28 Vampire, J 34 Hawker Hunter, J 35B Draken. Explore Rudolf Röd, Rudolf Blå and Rudolf Gul as division identities. | One dated J 35B edition first; expand to the other aircraft and division-specific editions after checking aircraft allocation, designation, codes, markings and dates. Do not assume every aircraft served in every division. |
| Berga — Marinens 1. helikopterdivision / later 11. helikopterdivision | HKP 1 Vertol 44 (earlier formation), HKP 4 Vertol 107, HKP 6 JetRanger. Research naval paint, markings, aircraft numbers and rescue-era crew clothing. | One documented 11. helikopterdivision HKP 4 edition first; HKP 1 and HKP 6 as future model/card candidates. Respect the change of formation designation and the 1998 reorganization into Svea helikopterbataljon. |
| Ing 1 — Svea ingenjörregemente / Svea ingenjörkår, Almnäs near Södertälje | Period engineer personnel, uniforms, insignia, support vehicles and engineering equipment. | One dated engineer section edition first. Verify exact vehicle allocations separately before adding bridge-laying, recovery or transport vehicle models. Use the historically correct regiment or corps designation for the selected year. |

Evidence leads for the new Swedish reference collections (formation/equipment association is not yet a full visual authentication):

- [F 18 veterans' association — wing history and division names](https://f18.se/joomla/index.php?Itemid=67&catid=2&id=83%3Akungl-sodertorns-flygflottilj-f18-historia&option=com_content&view=article) and [AEF — F 18 aircraft history](https://www.aef.se/Flygvapnet/Notiser/Flottiljer/F18_Notis.htm). Resolve conflicting exact changeover years before assigning a dated aircraft edition.
- [AEF — HKP 1](https://www.aef.se/Flygvapnet/Notiser/Helikoptrar/Hkp-1.htm), [AEF — HKP 4](https://www.aef.se/Flygvapnet/Notiser/Helikoptrar/Hkp-4.htm), [NE — Svea helikopterbataljon](https://www.ne.se/uppslagsverk/skola/avancerad/svea-helikopterbataljon), and [Flygvapenmuseum Helikopter — aircraft collection](https://flygvapenmuseumhelikopter.se/vara-helikoptrar/). Confirm the exact HKP 4 subvariant, serial, livery and date for Berga before release. The museum's HKP 6 Y54 is a useful individual-aircraft research lead; verify its precise time period and organizational label.
- [Svenska Militära Minnesmärken — Stockholms län](https://svmm.se/lander/registerkort-sverige/b-stockholms-lan/) and [NE — Ing 1](https://www.ne.se/uppslagsverk/skola/avancerad/ing-1). Ing 1 was based at Almnäs in the 1970–1997 period; check its changing organizational title and uniform/equipment evidence for the specific chosen date.

#### International collections — examples and expansion direction

Build a global military collection, not a catalog centered on one country's equipment. A British aviation enthusiast, French tank collector, Canadian veteran or Japanese armor enthusiast should be able to find the same depth and emotional connection as the Swedish reference player. Curate by historically documented service identity, not merely by country of manufacture. The same equipment family may have genuinely different national designations, configurations, paint schemes, uniforms and crew languages.

| Country | Formation / collection lead | Equipment and possible collectible identity |
| --- | --- | --- |
| United Kingdom | RAF No. 92 Squadron, WWII | Spitfire; a dated squadron edition on the existing card once the exact mark and markings are established. |
| United Kingdom | 7th Armoured Division, Desert Rats | Cromwell; the documented memorial recreation of 'Little Audrey II' is a potential individual-machine research lead, not an authenticated game asset. |
| France | 2e Division blindée, 1944 | Sherman; archival material identifies M4A2 'Brantôme' of the 12e régiment de cuirassiers as an individual-machine research lead. |
| United States | 1st Cavalry Division (Airmobile), Vietnam era | UH-1 Iroquois ('Huey'); a future transport-helicopter model with its own US crew voice and exact period identity. |
| Germany | Panzerbataillon 203 | Leopard 2 family; select a documented historical configuration and year. Do not reuse the Swedish Strv 121 mesh if the actual variant differs. |
| Canada | Lord Strathcona's Horse (Royal Canadians) | Leopard C2, Leopard 2; verify the specific historical vehicle variant, date and markings. |
| Finland | Finnish Air Force, Cold War | J 35BS Draken and MiG-21; research specific squadrons, airframe numbers and Finnish-language crew identity. |
| Additional markets | Poland, Japan, South Korea, Italy, Australia, Brazil and others | Prioritize a researched mixture of aviation, armored, infantry and support formations from different eras, including Soviet-era equipment in its actual national service context. These are candidate markets, not claims about particular units. |

Initial international source leads:

- [RAF — 92 Squadron](https://www.raf.mod.uk/our-organisation/squadrons/92-squadron/).
- [Imperial War Museums — Desert Rats memorial and Little Audrey II](https://memorials.iwm.org.uk/memorial/19590).
- [ECPAD — 2e DB archive, including Sherman Brantôme](https://archives.ecpad.fr/archives/acceder-a-la-liste-des-series-photographiques?detail=139197).
- [US Army — origins of Army Aviation and the UH-1 era](https://home.army.mil/rucker/history) and [1st Cavalry Division](https://www.army.mil/1stcav/).
- [Bundeswehr — Panzerbataillon 203](https://www.bundeswehr.de/de/organisation/heer/struktur/10-panzerdivision/panzerbrigade-45/panzerbataillon-203).
- [Canadian Army — Lord Strathcona's Horse](https://www.canada.ca/en/army/corporate/3-canadian-division/lord-strathconas-horse.html).
- [Finnish Aviation Museum aircraft listing](https://aviationmuseum.eu/Blogvorm/suomen-ilmailumuseo/) (secondary source; corroborate with the museum's own records).

The named international collections are prioritized research and expansion examples, not promises that every model will be implemented in the first playable release. Start the international edition pipeline with at least one approved non-Swedish edition of an existing card (e.g. RAF 92 Squadron Spitfire) in parallel with the Swedish reference collections. Later drops should rotate nations, eras and branches rather than repeatedly favoring Sweden. Keep the roster and featured collections globally diverse. No modern geopolitical alignment, exclusive national deck or current-conflict reenactment is required.

#### Collection experience

Build a premium interactive hangar / field museum with a rotating 3D model, zoom, accurate edition name, nation, period, formation and a compact historical note. The collection browser should support browsing and filtering by era, nation, equipment family, role and formation. Show available and not-yet-collected editions with clear acquisition information once progression exists. Selecting an owned edition applies it to the same gameplay card in the deck, and the chosen identity persists locally.

Provide a formation collection page: for example, P 10 with its authenticated vehicles and infantry editions. Completing a historically curated set may award a profile emblem, display stand or other non-power recognition. Players should also be able to assemble a thematic deck around their favorite nation, era or formation if they wish. Never impose faction locks or mandatory formation bonuses in the main competitive mode. A historically constrained exhibition mode may be considered later, separately from standard ranked play.

For the first release, implement the collection browser, model inspection, base models and the target of five Swedish reference editions (two P 10, one F 18, one Berga and one Ing 1), plus at least one non-Swedish edition of an existing card. All approved editions must be selectable and deployable. If exact visual evidence is insufficient, keep the edition visibly marked as a research candidate or historically inspired; do not ship a false claim of authenticity. Avoid building a giant unverified catalog. Future collections should multiply the value of the shared art pipeline without multiplying balance work.

#### Competitive mastery and commercial guardrails

The competitive edge is earned through understanding card roles, recognizing threats, managing Supply and improving decisions. Make the core competitive layer attractive in its own right: readable and consistent cards, deliberate counterplay, reliable match outcomes, eventual fair ranked matchmaking, deck sharing and useful match statistics. Future mastery may award display-only vehicle insignia or profile recognition; distinguish invented mastery markings from historical markings.

Cosmetic rarity reflects collectibility, provenance or craftsmanship, never combat power. Do not sell improved stats, exclusive stronger cards, faster deployment, smaller target profiles, lower visibility or better matchmaking. Keep cosmetic identity, equipment/card unlock state and competitive rank independent. Ensure any future card access system offers an equitable path to competitive eligibility; ranked play uses standardized stats and a fair accessible card pool. Offer direct cosmetic acquisition and meaningful earnable alternatives; do not require random purchases or expiring availability to complete a historical set.

Two success measures should coexist: players want to collect and inspect equipment even outside matches, and players want to return for another match even without a collection reward. Validate both with real players before expanding the catalog.

### Unit voice-over and authentic sound identity

**Every playable unit must have its own voice.** Unit VO is part of both the gameplay feedback and the emotional value of the collection. A vehicle is never just a silent model or a generic faction voice; it has a crew, a personality and a recognizable acoustic identity. Infantry speaks directly, armored crews speak through a restrained intercom/radio treatment, and pilots or helicopter crews speak with service-appropriate delivery. Use original performances and game dialogue, not imitation of identifiable real people or recordings of real operations.

- The represented unit's service language is the default, independent of the UI language, country of manufacture, and player's location. A Swedish Leopard speaks Swedish; a German Leopard speaks German; a Finnish aircraft speaks Finnish where appropriate to the represented crew. For historically multilingual formations, select a documented and appropriate language identity rather than assuming a single national language. The chosen edition can override a compatible card's voice set when its represented service, period or crew differs.
- Each equipment/personnel card requires individually authored, role-specific lines and a distinct performed voice identity; voices can share an actor where budget requires, but must not be indistinguishable. A livery-only change within the same service and period may reuse a compatible voice set. Historically specific editions may introduce verified callsign conventions or new voices without creating new gameplay cards. Distinguish actual historical callsigns from fictional game dialogue.
- Write short, believable, non-procedural lines, with at least two variants for each of six applicable event categories: deployment, acknowledgment or movement, engagement, taking damage, successful action, and defeat/withdrawal. For temporary aircraft or unarmed support, adapt the events to arrival, approach, interception or delivery, damage, success and departure; never force inappropriate dialogue. Aim for 12–18 lines per equipment/personnel card initially (300–450 for the 25 equipment cards, before edition-specific additions). Prefer short clips, recognizable deliveries and controlled variation over constant chatter.
- Provide optional translated subtitles in the player's UI language, with a speaker/card label and a glossary for key terms. Keep the original-language voices as the canonical experience; optional VO mute, independent VO volume, subtitle size/visibility and standardized critical sound cues must preserve usability and competitive equality. Do not assume every player can understand a foreign-language tactical phrase.
- Avoid exaggerated accents, nationality caricatures, slurs, ideology, invented historical quotes and copied voice lines from other games. Native speakers must review pronunciation, grammar, idiom, period vocabulary and performance. Authenticity is a creative goal, not a claim that the scripted utterances are actual historic transmissions. Use publicly documented terminology only where appropriate; do not model real operational communications or reproduce authentic contemporary procedures.

Illustrative script seeds (original game dialogue, pending native/period review; not historical quotations):

| Unit | Language | Deployment or acknowledgment | Other role-specific line |
| --- | --- | --- | --- |
| Strv 121 — P 10 | Swedish | "Vagnen är klar." (Tank ready.) | "Vi rullar vidare." (We're rolling on.) |
| Strf 9040 — P 10 | Swedish | "Besättningen är redo." (Crew ready.) | "Vi är fortfarande med." (We're still in it.) |
| J 35B — F 18 | Swedish | "Draken här." (Draken here.) | "Vi vänder hemåt." (We're heading home.) |
| HKP 4 — Berga | Swedish | "Vertolen är på väg." (The Vertol is on its way.) | "Klart här." (All clear here.) |
| Engineer Section — Ing 1 | Swedish | "Ingenjörerna är på plats." (Engineers are here.) | "Så där, klart!" (There, done!) |
| Spitfire — RAF | British English | "Spitfire ready." | "Heading home." |
| Saab 37 Viggen | Swedish | "Viggen på väg." (Viggen on the way.) | "Vi vänder tillbaka." (We're turning back.) |
| MiG-21 | Russian for the selected Soviet reference crew | "В воздухе." (Airborne.) | "Возвращаюсь." (I'm returning.) |
| A-10 | US English | "On my way." | "Heading back." |
| M1A2 Abrams | US English | "Crew's ready." | "We're still rolling." |
| T-34 | Russian for the selected Soviet reference crew | "Готовы!" (Ready!) | "Держимся!" (We're holding on!) |
| Gepard | German | "Gepard bereit." (Gepard ready.) | "Wir sind noch da." (We're still here.) |
| Renault FT | French | "Équipage prêt." (Crew ready.) | "On continue." (We carry on.) |

Build distinctive engine/track/rotor/propeller/jet signatures alongside VO so equipment can be recognized by sound without turning the match into a noisy radio simulation. Match-critical information is communicated through consistent UI and sound cues as well as VO. Friendly/enemy, variant, volume, speech timing and language must not provide additional tactical information or alter simulation, outcomes or the timing of input. Enemy speech must not disclose hidden cards, unrevealed commands or other information that the player cannot see under the match rules.

### International aviation collection expansion

Alongside the launch candidates, research the following aircraft as future gameplay sidegrades or distinct model/collection additions: British Hawker Hunter and Harrier, French Mirage III, US F-4 Phantom II and F-16, Soviet MiG-29, and Swedish J 28 Vampire and J 34 Hunter (including historically verified F 18 editions). Do not promise all aircraft as separate combat cards. A candidate may introduce a new playstyle only if the existing aviation loop stays understandable and fair. Select documented service variants, dates, squadrons, airframe numbers, insignia, liveries and crew languages before approving editions; the list is not a claim that particular aircraft served with a particular formation. Maintain an international aviation release plan, and do not conflate Sweden's F 18 wing with the F/A-18 aircraft designation.

### Onboarding and game flow

The first playable experience should be immediately understandable. Build a short interactive training match that teaches deployment, Supply, the card cycle, lane pressure and anti-air counterplay through actions rather than walls of text. Make it replayable and skippable.

Deliver the following complete flow: title screen → main menu → training or battle → deck builder → match → victory/defeat/draw results → rematch or return to menu. Also include a unit collection screen with readable statistics and a rotating model preview when feasible, plus sound settings and an accessible color distinction mode.

The battle HUD must prioritize the arena, readable unit health, time, Outpost status, Supply and the four hand cards. The results screen should explain at least the major objective outcomes and show useful simple statistics. Avoid adding systems that require excessive navigation before the next battle.

## ENGINE

Build a lightweight, maintainable game-specific architecture on top of Three.js and Colyseus. Keep authoritative gameplay simulation independent from rendering, networking transport, animation and audio. Data-driven unit definitions, arena definitions and balancing parameters must allow content iteration without rewriting systems. Do not build a generic engine first.

### Locked technology stack and dependency policy (v0.7)

| Layer | Required choice | Boundary / purpose |
| --- | --- | --- |
| Language | TypeScript, strict mode | Shared types, explicit interfaces and validated runtime messages; no untyped core state |
| 3D rendering | Three.js `WebGLRenderer`, WebGL 2 | Scene, camera, materials, lighting, instancing, glTF loader, animation; never owns gameplay |
| Client build | Vite | Fast dev loop, optimized production browser build |
| App UI | React + CSS | HUD, cards, menus, accessibility and pointer/touch controls; Three.js canvas remains outside React's frame-by-frame reconciliation |
| Simulation | Custom headless TypeScript package | Fixed-step gameplay and rules; pure testable domain logic, no browser/Three.js/Colyseus dependency |
| Multiplayer | Colyseus over WebSocket | Authoritative rooms, transport, room lifecycle, state synchronization, reconnection; gameplay rules stay in simulation |
| Server runtime | Node.js | Use a supported LTS version verified against the chosen dependencies |
| Models | Blender authoring; glTF 2.0 / GLB runtime | Standard loaders, shared meshes/materials, separate gameplay/inspection LODs |
| Audio | Web Audio API | UI, SFX and original-language VO; presentation only |
| Mobile packaging | Capacitor | iOS and Android WebView delivery; device viability must be measured, not presumed |
| Tests | Vitest + Playwright | Headless domain and integration tests; real client browser sessions and mobile viewport smoke tests |
| Persistence (later) | PostgreSQL when server persistence is required | Accounts, collection ownership and progression; no database required for the initial match server |

Use a TypeScript monorepo. Default to npm workspaces unless the existing repository already uses a suitable workspace manager; record the choice. Pin compatible dependency versions with a committed lockfile and document the Node version, package manager, installation and build steps. Use stable documented APIs for the selected versions; do not copy code for mismatched versions. New runtime dependencies require a concrete reason, license review and an estimate of size/performance cost. Do not introduce a generic ECS, physics engine, alternate renderer, custom netcode framework, microservices, Kubernetes, paid runtime services or a custom database layer without explicit approval. Three.js and Colyseus are intentional exceptions to the obsolete no-library rule. WebGPU, Unity and Godot are not baseline choices; any migration requires evidence from the feasibility gate and an owner decision.

### Repository layout and subsystem contracts

Adapt these paths only if an existing repository has equivalent clean boundaries. Do not replace working project files merely to match this tree.

```text
warline/
  apps/
    client/             # Vite, React, Three.js, input, audio, presentation
    server/             # Node.js, Colyseus rooms, validation, connection lifecycle
  packages/
    simulation/         # headless fixed-step rules, unit AI, replay runner
    protocol/           # versioned wire schemas, commands and public/private views
    content/            # data, stable IDs, arena/role/card definitions and balance
    assets/             # shared asset manifests and original runtime assets
  tools/                # asset validation, balance lab, viewer, profiling
  tests/                # integration, browser E2E and reference regression tests
  main-ref/visual/      # reviewed V01–V07 concept references and index
  docs/                 # architecture, decisions, design and test evidence
  STATUS.md
  package.json
  package-lock.json     # or the existing workspace manager's lockfile
```

- `simulation` imports only platform-independent gameplay/content types and data. It exposes explicit match creation, legal-command application, tick advance, player-visible projection, result and replay/checksum interfaces. No DOM, Three.js, sockets, server SDK, timers, storage, React or audio in this package. The server and test harness call it; the client may use pure shared helpers for placement previews, but never authoritatively advance an online match.
- `content` holds validated versioned definitions with stable card/edition IDs. Separate rules data from visual/audio manifests and do not load large assets into the headless simulator. Freeze the content/rules version for each running match. Do not allow arbitrary data supplied by a client to define stats, Supply costs or targeting.
- `protocol` defines transport-neutral versioned commands, acknowledgments, player-specific state projections and presentation events. Keep internal state types distinct from wire/public types. Use the chosen Colyseus version's supported serialization and visibility facilities in the server adapter; validate every incoming runtime payload, not just its TypeScript type.
- `server` creates the room, resolves player identity and slot, schedules simulation ticks, validates and sequences commands, projects state per recipient, sends events and finalizes results. Bots run here for connected bot matches. Tests may call the same headless simulation directly without sockets.
- `client` maps touch/mouse actions to commands and authoritative state to Three.js and React. One renderer and frame loop, pooled render objects and interpolated transforms; avoid React rerenders for every moving unit. Client caches, animation events, asset loading and network timing never change authoritative damage, movement, Supply or victory.
- `assets` and `tools` must not become dependencies of gameplay rules. Reuse an equipment mesh and materials across variants, with versioned manifests, measurable asset budgets and clearly documented rights.

Root-level documented commands must support install, dev (both client and server), build, strict typecheck, unit tests, network integration tests and Playwright E2E. Provide a one-command local development startup, clear client/server URLs, a private room creation/join path, a bot match path and a reproducible test seed. Do not hard-code developer-machine file paths or committed secrets. Use environment-based URLs so real phones can connect to a reachable test server, not their own `localhost`.

### Simulation and game systems

- Fixed-timestep server simulation: start at **20 ticks per second (50 ms per tick)**, with client-side interpolation at render rate. Initial state synchronization target: 10–20 updates per second, independently of rendering. These are tunable performance/feel targets, not a mandate to keep an inadequate rate. Use explicit simulation commands, seeded randomness and stable processing order; never make gameplay decisions using render frame time. Match time, regeneration and cooldowns advance by authoritative simulation ticks. Record and investigate server stalls; do not silently skip simulation work or allow an unbounded catch-up loop.
- Implement the full match lifecycle, Supply, deck cycling, placement validation, objectives, victory conditions, damage, projectile resolution, status effects only where justified, unit spawning, death and cleanup. Add data-driven deployable emplacement lifetime, finite visible mine token consumption, bounded boost expiration/no stacking and deterministic local escort/spacing behavior; implement and test these as distinct state transitions.
- Implement a compact lane graph, local avoidance, formation spacing, spatial partitioning and efficient deterministic target selection. Keep the ground, persistent low-air and temporary sortie layers separate.
- Implement the fixed-wing lifecycle as an explicit state machine. Store commitment tick, warning end, marked point, target mask, single-attack budget, cancellation/exit state and deterministic release/intercept ordering. Unit/aircraft presentation is interpolated from simulation state; never derive combat outcomes from visual flight speed, particle collisions or audio. Test exactly-once events, late interception, missing targets and simultaneous legal responses in a headless harness.
- Make movement, target eligibility, combat and special abilities testable without WebGL. Store a replay header containing simulation/protocol/content versions, seed, arena, initial decks and initial conditions, followed by accepted commands in authoritative tick/order, lifecycle events that affect rules, and periodic checksums. Compare replays within the same supported simulation/content versions. Do not require deterministic peer-to-peer clients or assume cross-platform floating-point equivalence. Store private replay data securely and do not expose hidden cards to a live opponent.
- Provide an AI commander that observes legal public battle information, manages its own hand and Supply, reacts to threats, deploys counters, balances lanes and occasionally creates planned pushes. It obeys exactly the same rules as the player, with no access to the opponent's hidden hand or future commands. Difficulty changes decision quality and reaction delay, not unit stats or resource income.

### Rendering, assets and animation

- Build reusable game-specific presentation components using Three.js scene graphs, meshes, materials, textures, `GLTFLoader`, geometry helpers, instancing and animation APIs. Use standard glTF/GLB assets, shared geometry/materials and a small set of coherent stylized materials. Prefer built-in Three.js material features and baked/cheap contact shading; custom shaders only where a measured visual or performance need justifies them. Do not reimplement glTF parsing, matrix transforms, WebGL buffer management, texture upload or a general renderer.
- Implement orthographic camera transforms, pointer-to-world placement, terrain rendering, lighting, shadows, fog where appropriate and readable material response. Achieve the approved art direction with a coherent system, not hard-coded lighting in every individual asset.
- Start with a simple directional-light and ambient-light model, baked or inexpensive contact shadows and scalable shadow quality. Prefer clear gameplay visibility and steady performance over expensive post-processing.
- Build modular animations for infantry walk/fire, wheel and track motion, turret traverse, gun recoil, rotor spin, helicopter banking, aircraft passes, deployment and destruction. Ensure animation never changes authoritative gameplay timing.
- Build a pooled effects system for dust, muzzle flashes, impact feedback, smoke and debris. Limit transparent overdraw and particle counts on mobile. Make visual and sound feedback proportional to the importance of the event.
- Use Web Audio for music, vehicle ambience, UI feedback, distinct weapon-role sounds and original-language unit VO. Support browser autoplay constraints, master/music/effects/VO controls, subtitle controls and limits on concurrent voices. Keep voice playback entirely separate from simulation timing.
- Establish initial profiling budgets as hypotheses, not promises: 60 FPS target (16.7 ms/frame), stable 30 FPS lower-tier (33.3 ms/frame), approximately 300k visible triangles and 100 draw calls on the first mobile slice, with simplified repeated trees, one main light, capped transparent effects and a device-pixel-ratio cap initially 1.5. Measure worst-case play; revise budgets based on actual devices. Prioritize a stable frame time, crisp silhouettes and touch response over fidelity.
- Implement graceful quality settings, responsive resize, pixel-ratio caps, safe-area handling, pointer/touch input and a visible fallback for unsupported WebGL 2 contexts. Handle WebGL context loss/restoration, page visibility and mobile app background/foreground transitions. A connected match continues on the server when either client backgrounds or loses connection; never pause a shared match because a tab is hidden. On return, reconnect/resynchronize and resume rendering current authoritative state, not a backlog of local simulation. Only an explicitly offline developer/training adapter may pause its local simulation. Dispose pooled/unused Three.js resources on match and screen teardown, and test repeated rematches for leaks.

### Historical content architecture

Keep gameplay definitions, equipment models and historical editions in separate versioned data registries. A card points to an equipment model; an edition references a compatible card/model and supplies cosmetic materials, decals, optional visual components and provenance metadata. Author the exact schema in the engine documentation; stable IDs must survive display-name or balance changes.

Use a shared model and texture pipeline with reusable camouflage masks, decal layers, material atlases, configurable visual attachments and infantry uniform components. Reuse geometry only where historically appropriate. Distinct model configurations must remain visually accurate rather than being forced into a single recolor. Store collection inspection LODs separately from gameplay budgets where useful; load only equipped editions and necessary assets in a match. Avoid one complete duplicated GLB per simple livery.

Gameplay simulation, network commands and replay checksums use the gameplay card ID and balance data, not the cosmetic ID. Edition selection is presentation metadata. Validate compatibility, prevent duplicates of the same card through alternate editions, and automatically test that all editions share the same gameplay behavior, selection bounds, visibility standards and competitive targetability. Preserve readable team overlays independently of historical camouflage. A competitive visibility mode may render a standardized approved appearance without altering owned cosmetics in the collection.

### Voice content architecture

Maintain a versioned `VoiceSet` registry and a `VoiceLine` manifest. The card defines a default voice-set ID; a compatible edition can supply an approved override. Fields should include language/locale, represented service and era, speaker/role, event key, line ID, original text, pronunciation notes if needed, localized subtitle keys, asset path, duration, provenance/rights status and reviewer status. Use stable IDs and original language recordings; never silently fall back to a generic English soldier for missing localized assets. In development only, explicitly label temporary audio or subtitle-only placeholders.

Drive speech from presentation-side semantic events emitted after accepted, visible gameplay state changes. Use role-appropriate event mapping, deterministic-independent clip selection, recent-line avoidance, per-unit and global cooldowns, priority-based interruption, a short queue and a small concurrency cap. Deployment acknowledgment and meaningful successful actions take priority over repetitive background chatter; critical gameplay cues take priority over all decorative speech. Prevent repeated deploy or select actions from spamming audio. Use restrained effects (e.g. light radio coloration for crew voices) and consistent perceived loudness. Do not make players wait for a VO line to finish before they can act.

Use native Web Audio and locally stored compressed audio with supported browser formats (for example Opus and an AAC fallback if required by the device/browser matrix). Preload only core UI sounds and the selected match voice sets, cache clips where appropriate and measure memory, bandwidth and decoding impact. If approved voice generation or recording tools are available, use them offline with documented rights and explicit performer consent. Otherwise deliver a recording script and temporary placeholders honestly; placeholders do not satisfy the final VO quality gate.

### Tools

Build internal tools that make the game easier to author, tune and debug. Upgrade tools if they slow down or obstruct production. At minimum:

- Unit viewer with model inspection, animations, bounds, target masks and scale comparison at gameplay camera distance.
- Arena/debug view for deployment zones, path nodes, unit colliders, range, target selection and performance metrics.
- Balance sandbox to spawn arbitrary legal unit matchups, modify tuning data, run seeded scenarios and record outcomes.
- Replay runner for bugs, regression testing and inspecting combat decisions.
- Asset validation for missing references, invalid model data and excessive asset sizes.
- VO preview and validation tool: audition all lines per card/edition, inspect original text, subtitle translations, event coverage, native-language review, asset rights and match-time playback behavior. Flag missing clips, missing subtitle keys, incorrect language mappings and repetitive overlap.
- Historical edition authoring and review tool: inspect livery, decals, model components, reference evidence and approval status side by side; compare editions at both hangar and gameplay distance. Validate compatible card/model IDs and cosmetic-invariance tests.

Tools must improve the actual production workflow. Do not spend most of the project building a generic engine or editor before the game is playable.

### Multiplayer architecture

**Server-authoritative multiplayer is a baseline feature, not a later conversion.** Implement Colyseus in the first technical milestone. Start with one Node.js process, two player slots per room, a private create/join flow and a clearly labeled server-side bot option. Test independent clients on the same room before expanding the roster. Public ranked matchmaking, production authentication, durable player progression and live-service operations are later work, not prerequisites for private networked matches.

#### Authority and information boundaries

| State / action | Authority and visibility |
| --- | --- |
| Match clock, phase, RNG, Supply regeneration, deck order, draw/cycle, unit spawn, movement, targeting, damage, death, objectives and final result | Server simulation only; never trust a client-calculated result |
| Unit transforms, HP, public telegraphs, public objectives and remaining match time | Server-derived public projection; render/interpolate in both clients |
| Own deck, hand, next card and exact Supply | Server-derived private projection, sent only to that player's session; do not broadcast it and hide it in CSS |
| Opponent's unrevealed cards, private deck order, exact Supply and future commands | Not delivered to the opposing client; no debug leaks in normal player payloads |
| Cosmetic selections | Server validates permitted card/edition pairing; presentation only, never changes gameplay geometry, stats or timing |
| Deployment preview, selected card, local input feedback and audio/VFX | Client presentation; provisional until server acknowledgment |

Choose one canonical arena coordinate system and use it in the server, replay, placement tests and network protocol. Each client rotates/transforms the view so its own side is always at the bottom, without changing simulation coordinates. Convert pointer/touch positions to canonical coordinates before sending a command. Test identical legal placements and path lengths for both slots; never derive legality from screen pixels or a locally mirrored coordinate system.

#### Commands, synchronization and reconnect

- Define a minimal versioned command contract, e.g. `DeployCard { commandId, cardId, x, z, ... }`, with `x,z` in canonical arena coordinates; only include additional fields required by a specific card. Treat client timestamps/tick hints as diagnostics, not authority. The server obtains the player/slot from the authenticated or guest room session, not a client-supplied player ID. Validate the session, match phase, card in hand, Supply, card-specific targeting, finite in-bounds coordinates, placement zone and rate limits. Reject malformed, oversized, stale or illegal input without mutating state.
- Apply valid commands once in a stable authoritative tick/order. Make consumption of Supply, hand rotation, unit/sortie creation and public telegraph atomic. A duplicate command ID or retransmission must never charge twice or spawn twice. Return an explicit acknowledgment/rejection with the command ID and authoritative tick; reconcile pending UI and rejected placements. Define bounded deduplication and reconnect semantics and test them.
- Use supported Colyseus room/state APIs for server-derived state synchronization; start with 10–20 updates/sec. Send a complete baseline on join/rejoin and incremental state afterward. Use per-player views or targeted private messages for hidden state; test actual messages at the opponent's client. Include monotonically increasing tick/version identifiers. On incompatible version or invalid/missing state, reject or request a fresh baseline rather than silently drift.
- The client renders between received snapshots/patches with interpolation and bounded correction. Show local drag preview or pending feedback immediately, but do not grant predicted authoritative combat effects. Confirmed presentation events must be idempotent (no duplicated explosions, damage feedback or VO after rejoin). Do not build rollback netcode or deterministic lockstep; only the server needs to decide the real match. Tune interpolation buffering after profiling latency and responsiveness.
- Implement reconnect from the first network slice: reserve a disconnected slot for a bounded grace period (initial hypothesis: 30 seconds), restore the same player identity and private state, send a fresh baseline and reconcile pending commands. The clock and units continue. If the grace period expires, resolve according to an explicit forfeit rule; no bot takeover of a human unless a future mode clearly specifies it. Guard against duplicate sessions controlling one slot. Use documented Colyseus reconnection support for the pinned version. Show connection status and outcome accurately; never fake a successful rejoin.
- One server-side result is final and immutable. Both clients must see the same winning side and result ID. Release timers, rooms and resources after completion or abandonment. Rate-limit and validate inputs, use secure WebSocket transport for deployed builds, and keep private hand/order data server-side. Do not claim production-grade anti-cheat, authentication or security solely because the game is server-authoritative.

#### Real multiplayer test gate

Automate with Vitest integration tests using real Colyseus clients and with Playwright using two independent browser contexts, each joining the same live server room. A single browser rendering two teams or two local simulation instances is not this test. Require: real join and ready/start; one accepted deployment visible to both clients; correct private hand updates and Supply consumption; a rejected forged placement, insufficient-Supply attempt, invalid/NaN/out-of-bounds payload and duplicate command with unchanged state; a complete match with identical result; one client disconnecting and restoring its slot/state while the other continues; expiry/forfeit and room teardown. Verify the opponent cannot receive unrevealed cards, private state or hidden commands. Test both player camera transforms, rematches, version mismatch and recoverable connection interruption. Use controlled simulated network delays (e.g. 100 and 200 ms RTT) and record input acknowledgment and visible responsiveness; these are test conditions, not claims about production latency. Test clients on separate devices over a reachable network when available. Record precisely what is and is not exercised; no public-hosted service is implied by a local/private room test.

#### Mobile feasibility and performance gate

The web client is the first deliverable; Capacitor is the intended packaging path, not proof of native-store readiness. Build a minimal Capacitor shell as part of the earliest feasibility work, exercise the same client in iOS/Android WebViews on available real devices, and verify WebGL 2 support, touch input, aspect ratio/safe areas, audio unlock, background/foreground, networking/rejoin and sustained frame time. Keep a device matrix with OS/WebView/browser, GPU/device, quality preset, resolution/DPR, unit/effect counts and tested build version. A Playwright mobile viewport is useful for layout, but not a substitute for real device performance.

Use the existing rendering budgets (60 FPS target on representative modern hardware; stable 30 FPS lower tier; initially ~300k visible triangles, ~100 draw calls, DPR cap 1.5) as starting hypotheses. Profile a representative scene and a busy match, including CPU/GPU frame time where measurable, p50/p95 frame time, server tick time and overruns, peak entities/effects, memory trend, asset transfer, initial load and rematch stability. Aim for server tick work comfortably under the 50 ms interval in the representative worst-case match; record actual percentiles. Set final device/size/memory budgets after measurements, not by guessing. If device access or signing is unavailable, state that explicitly, provide browser evidence and flag native feasibility as pending; do not certify iOS/Android readiness. If the WebView cannot meet the target after reasonable optimization, document the measured bottleneck, options and trade-offs and seek the owner's decision before changing the chosen stack.

#### Official technical references for implementation

- [Three.js documentation](https://threejs.org/docs/), [glTF loader](https://threejs.org/docs/#examples/en/loaders/GLTFLoader)
- [Colyseus documentation](https://docs.colyseus.io/)
- [Vite guide](https://vite.dev/guide/), [TypeScript documentation](https://www.typescriptlang.org/docs/), [React documentation](https://react.dev/)
- [Capacitor documentation](https://capacitorjs.com/docs), [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/)

These are starting points for the research/compatibility check; the implementation agent must verify the exact package versions and APIs used.

## BUILDING PHASE

Fan out subagents and use deep, deliberate implementation work when the agent runtime supports parallel execution. Split work by subsystem with clear ownership, interfaces and dependencies. If parallel agents are unavailable, execute the same roles sequentially. Do not invent capabilities or claim that reviews, tools or tests were run if they were not.

Suggested agent responsibilities:

| Agent | Responsibility |
| --- | --- |
| Lead / integrator | Own the product vision, architecture contracts, build order, integration and release quality. |
| Game design / balance | Core loop, unit roles, Supply, card cycle, match rules and balance tests. |
| Gameplay engineering | Simulation, unit behaviors, lane movement, targeting, combat and objectives. |
| Rendering / client | Three.js scene, materials, lighting, model pipeline, animation, effects, mobile optimization and visual QA. |
| Multiplayer / server | Colyseus rooms, authoritative simulation integration, private state, command validation, reconnect, networking tests and room lifecycle. |
| Art / content | Locked references, coherent unit assets, terrain, structures, card portraits and effects. |
| Historical research / collection | Verify equipment model variants, dates, formations, liveries and uniform references; maintain provenance and review each historical edition. |
| UX / UI / audio | Input, HUD, deck builder, training, collection, accessibility, feedback and sound. |
| Voice direction / localization | Original-language scripts, casting or approved voice production, native-speaker review, subtitles, recording rights, event coverage and in-match audio quality. |
| AI engineering | Legal AI decisions, difficulty, counterplay and seeded bot scenarios. |
| Specialist critics / QA | Independently inspect gameplay, visual fidelity, UX, performance, balance, reliability, voice/localization quality and regressions. |

Builder agents should not be the only judges of their own work. Critics must test real builds, inspect screenshots and compare actual gameplay to the approved references. Use separate branches or clearly partitioned files where practical; integrate small, tested changes frequently.

### Build order and quality gates

**Round 0 — Research and technical proof (mandatory).** Read the document and existing repository, verify the locked stack/version compatibility, set up the monorepo and automated checks, and prove representative Three.js mobile rendering and two independent Colyseus clients. Exit with working code, tests, a measured first rendering baseline, explicit mobile device coverage and clear risks, not an endless research exercise. Do not begin large-scale assets or single-player-only gameplay before the authoritative room and command path work.

### Mandatory implementation milestones (v0.7)

Use these labels in `STATUS.md`. They are implementation gates, distinct from the balance scenarios M01–M10 and T01–T16. Keep the product scope small until the gates pass.

| Gate | Deliverable | Exit evidence |
| --- | --- | --- |
| TECH-0 | Stack, repo, mobile rendering feasibility | Pinned dependencies, documented local dev/build commands, Three.js portrait scene with simple representative geometry, baseline profiling and Capacitor smoke attempt; actual device coverage or explicit blocker |
| TECH-1 | Authoritative network skeleton | Two independent real clients join a Colyseus room; server tick, one validated test command, public state, private recipient data and reconnect/resync; automated integration and browser evidence |
| TECH-2 | Thin end-to-end match | Eight-card deck/four-card hand, Supply, valid deployment, autonomous simple units, two crossings, HQ/Outposts, timer, result and rematch; both human-vs-human and server-side bot path |
| TECH-3 | Core ground counters | Infantry, armor, light vehicles, AT and defense; M01–M10 scenarios as applicable, reproducible balance lab and logs |
| TECH-4 | Air counters | Persistent helicopter, AA, visible jet sorties and interception; warning, one-shot budget and cancellation tests; real networked matches |
| TECH-5 | Twelve-card MVP | All 12 MVP cards, complete legal network matches, bot matches, full multiplayer test gate and core scenario evidence; human comprehension/fun evidence or explicitly pending human gate |
| TECH-6 | Playable V01 visual slice | Original stylized assets, actual mobile-size gameplay captures, readable unit silhouettes, touch controls, representative motion/effects/VO; no fake engine screenshots |
| TECH-7 | Real device validation | iOS/Android browser and Capacitor WebView tests where available, performance and reconnect/background tests, optimizations; report blockers, do not claim native readiness without evidence |
| TECH-8 | Content expansion and product flow | Only after MVP quality gates: full 28-card initial roster, collection, historical editions, native-language VO, onboarding, menus and persistence; further production multiplayer services scoped separately |

TECH-6 art exploration may run in parallel after the camera/scale contracts are set, and device checks repeat throughout. No gate may be declared complete from mocked data or generated images. A blocked real-device or human-playtest gate must be explicitly recorded and kept distinct from passed automated tests. If the owner changes a locked decision, record the dated change and update all affected contracts before implementation.

**Round 1 — Prove the gameplay.** After TECH-0 and TECH-1, build a simple, playable authoritative battlefield with two lanes, two Outposts and HQ per side, Supply, card cycling, deployment, ground and air target layers, and a basic server-side AI opponent. Use temporary art. Finish complete matches between two independent network clients as well as against the bot, and validate that deployment decisions are interesting. Fix fundamental interaction or pacing problems before investing heavily in assets. Implement the 12-card MVP and M01–M10 scenario suite first; run the human counter-comprehension gate before scaling the roster. Start with a thin complete playable match and progressively introduce the remaining MVP cards, rather than producing 12 polished assets before playing. Add full T01–T16 tests as their relevant content is implemented. Record matrix cells as unverified, pass, fail or conditional; never claim numerical targets were met without evidence.

**Round 2 — Prove the art and mobile client.** Build the polished vertical slice with the representative units, terrain, lighting, effects, real-time motion and the intended gameplay camera. Test actual mobile interaction and performance. Lock the art, scale and production conventions only when the slice works as a game. Prove the shared model/edition pipeline on the P 10 collection pilot, including independent team readability and a museum inspection view. In parallel, validate one non-Swedish edition and contrasting Swedish, English and other native-language voices at actual match pace. Prototype the additional support and aviation roles with placeholder art before expanding content production; require the V07 jet sequence and actual-game-size captures to pass the same clarity and performance checks as V01. Lock the V01 match composition at actual phone size and require independent visual comparison to the approved reference; V02–V07 must derive from that scene and shared model pipeline.

**Round 3 — Build the full game.** Only after the MVP and art slice pass their gates, complete the initial 28-card roster (25 equipment plus three utility cards), AI difficulty, deck building, onboarding, menus, unit collection, match results, audio and local persistence. Expand content using proven pipelines. Deliver the basic historical collection across P 10, F 18, Berga, Ing 1 and at least one non-Swedish reference edition, with verified or transparently labeled identities and persistent selection. Complete unique original-language VO sets and translated subtitles for all playable units. Keep only features that support the design pillars.

**Round 4 — Critique, balance and polish.** Run repeated real two-client matches, bot matches, seeded simulations, network latency/reconnect tests and device/browser/WebView tests. Have independent critics evaluate style, motion, readability, input, pacing, counterplay and performance. Prioritize the largest player-facing problems. Fix issues and verify that changes improve the game rather than merely adding complexity.

**Round 5 — Release validation.** Produce a clean browser client and authoritative server build, instructions for running both and joining a room, a technical overview, known limitations, a multiplayer and mobile test report and the final design/balance data. Do not mark the game complete while core functionality remains mocked, broken or untested.

### Iteration process

Do multiple rounds of **build → play → review → diagnose → fix → verify**. After each round, identify the root causes of the most important failures. Distinguish observed problems from proposed solutions. Keep design, implementation and critique separate enough to challenge weak assumptions.

Use screenshots from the actual gameplay camera and short recordings of real matches to evaluate art and motion. Compare them to the locked references across silhouette, visual style, team readability, lighting, animation, effects and UI. Test mobile touch interactions and gameplay responsiveness rather than relying on desktop screenshots alone.

If a change makes gameplay, performance or visual quality worse, revert that specific change or repair it before continuing. Never discard unrelated work. If the team gets stuck because references, technical knowledge or design rules are insufficient, return to targeted research, update the relevant document and then continue building.

### Tracking and context continuity

Maintain a global `STATUS.md` and the following supporting documents in the repository (adapt paths if equivalent files already exist):

- `GAME_DESIGN.md` — current game design and agreed rules.
- `docs/RESEARCH.md` — research findings, references and implications.
- `docs/ART_DIRECTION.md` — approved visual rules, V01–V07 reference index, camera/scale conventions and actual comparison captures.
- `docs/HISTORICAL_COLLECTION.md` — equipment/edition registry, provenance, reference links, uncertainty and approval status; never silently promote an unverified claim.
- `docs/VOICE_DIRECTION.md` — casting/voice identity, original scripts, translations, native-language review, consent/usage rights, audio budgets and coverage by card/edition.
- `docs/ENGINE.md` — locked stack, versions, package boundaries, architecture, tick and performance budgets, mobile feasibility.
- `docs/NETWORKING.md` — room lifecycle, protocol/versioning, canonical coordinates, authority/visibility matrix, command validation and deduplication, reconnect policy, network tests and known limitations.
- `docs/DECISIONS.md` — dated decisions, rationale and superseded choices.
- `docs/BALANCE.md` — unit roles, directional counter matrix, balance hypotheses, M01–M10 and T01–T16 scenario definitions, replay evidence, test findings and human playtest observations.
- `docs/QA.md` — verification status, defects, performance and known limitations.
- `main-ref/` — locked visual references.

The global status file should record the current milestone, finished work, active agent ownership, blockers, priorities, unresolved risks and the next concrete steps. Keep detailed history in version control and decision/test logs. Read and update the tracking files before and after context compaction, agent handoffs and long implementation rounds. Do not silently overwrite locked decisions. Record why a design change is needed and what evidence supports it.

## DEFINITION OF DONE

### First playable milestone (MVP) acceptance

- Play a complete legal match between two independent clients in the same live authoritative Colyseus room, and a complete server-side bot match, using the 12-card pool and eight-card decks; four visible hand cards, Supply, valid deployment, autonomous behavior, two crossings and symmetric objectives. Correct synchronized result and rematch. The multiplayer test gate in ENGINE is mandatory; hidden state isolation, duplicate command protection and reconnect must pass.
- The M01–M10 test suite has evidence, including useful trade-offs and distinct air/ground counters; regressions and tuning are logged. If human testers are unavailable, clearly mark the human gate pending instead of claiming proven fun.
- A representative playable scene from the locked camera implements the Stylized Military Miniatures direction. Actual phone-size captures and measured mobile performance exist or missing device coverage is explicit. At least one real tank, infantry group, IFV, jeep, AA, helicopter and jet silhouette is legible. Temporary VO or art is acceptable only if labeled in the MVP.
- Do not require the entire Field Museum, public matchmaking queues, production accounts, public hosting, all 28 cards, monetization, progression or all final VO to reach this milestone. Private networked 1v1 rooms are mandatory; these broader services are later gates, not excuses to delay playable combat.

### First complete release acceptance

The first release is complete when the following are true, not merely when individual systems exist:

- The player can open the browser game, learn the rules, build a valid deck, create/join a private room for real human-vs-human PvP or select a clearly labeled server-side bot match, see a server-verified result and immediately rematch. Both players receive consistent authoritative results. Public ranked services are not implied.
- All 25 initial equipment cards are visually recognizable, deployable, animated, mechanically distinct and correctly represented in their card data; Bunker, Vehicle Mines and Covering Fire complete the 28-card initial pool and pass their bounded-effect tests.
- The collection supports inspecting and selecting historical editions. The target is two P 10 editions, one F 18 Draken, one Berga HKP 4, one Ing 1 Engineer Section and at least one non-Swedish edition. Exact edition claims are verified or transparently labeled; uncertain research candidates are not represented as fully authenticated. Cosmetic choices do not alter gameplay, team readability or competitive outcomes.
- Every initial playable equipment/personnel card has a distinct, complete, native-language VO set with original role-appropriate lines, native-speaker review, appropriate subtitles, licensed/consented audio, and tested event coverage. No missing or generic fallback VO, distracting overlap, audio-dependent gameplay timing or unfair information leaks. The player can mute speech without losing critical gameplay information.
- Ground units, persistent attack helicopters, transient support helicopter deliveries and fixed-wing aircraft interact according to the same explicit combat rules. All four jets and the Spitfire have distinct, legible roles, verified bounded sorties and no HQ damage; T13–T16 pass or the relevant design is revised before release. Engineer support and air delivery are capped, readable and separately tested. Dedicated counters work and every starting deck has meaningful tactical choices.
- Supply, card rotation, legal placement, lane movement, target selection, damage, victory, overtime and tiebreaks pass reproducible tests, including edge cases such as simultaneous destruction, invalid placements and a missed/intercepted sortie.
- The AI obeys player rules, can use every major unit category and provides credible pressure and counterplay.
- Touch and mouse controls work. The whole battlefield is visible, team identity is unambiguous and feedback is clear even in busy battles. The game is visually coherent with approved references and does not rely on placeholder art for the core experience.
- Real device/browser and Capacitor WebView testing reports frame time, peak unit/effect counts, server tick work, initial asset transfer size, loading behavior and reconnect/background handling. Establish budgets after the vertical slice and validate against the chosen targets. Report missing device coverage or signing/deployment blockers rather than claiming unsupported results. Native store readiness is a separate verified gate.
- Balance testing covers multiple decks and all relevant MVP and full-roster counter scenarios M01–M10 and T01–T16. Record sample sizes, conditions and limitations; each intended hard counter has evidence or a documented design revision. Seeded bot matches help detect obvious dominant strategies, but do not replace human playtests. The approved V01–V07 visual references are matched by original real-time assets and actual engine captures at mobile and desktop sizes; clearly distinguish concept art from playable output.
- The project has a reproducible client/server build/run procedure, a committed dependency lockfile, passing typecheck/unit/network/browser test commands, no required paid runtime dependency, no unresolved critical gameplay/networking defects and a clear record of what is not included (e.g. public hosting, public ranked matchmaking, production authentication, durable server-side progression). Actual private networked PvP is not optional.

The objective is to deliver a genuinely enjoyable, highly polished military arena game with a strong foundation for expansion. Do not confuse a long feature list with a good game. If the core battles are not fun, return to the design and fix them before building more content.
