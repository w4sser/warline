# WARLINE: card art brief (ChatGPT image generation)

Goal: epic, readable card illustrations at phone size, consistent across all 13 cards.
The in-game frame (category colour, cost gem, name bar) is drawn by the game, so the images must contain **no frame, no text, no numbers, no logos**.

## How to deliver
1. Paste the **style block** plus one **card prompt** into ChatGPT (image generation). Generate one card per chat message so every card gets the same style block.
2. Ask for **portrait 2:3, 1024×1536**. Keep the subject in the **upper 75 %**, because the bottom 25 % sits behind the name bar.
3. Send the images to me (Claude) named after the card id, e.g. `strv121.png`. I convert them to WebP, put them in `apps/client/public/cards/` and list them in `apps/client/src/game/cardArt.ts`.
4. If a card looks off, regenerate it with the same style block. Never change the style block between cards.

## Style block (paste first, every time)
> Stylised military game card illustration in the polished, chunky, slightly exaggerated style of a premium mobile strategy game (think bold Clash-Royale-like readability, but grounded military hardware, not cartoon characters). Dramatic low three-quarter hero angle, one clear subject filling the frame, strong rim light, warm key light from upper left, cool shadows, light atmospheric dust and motion. Rich saturated colours, clean shapes, crisp silhouette readable at 120 px wide. Painterly but sharp. Background: a simple blurred battlefield (green fields, dirt road, smoke) that never competes with the subject. No text, no letters, no numbers, no logos, no insignia text, no UI, no border or frame, no watermark. No gore, no visible casualties. Portrait 2:3.

## Card prompts
| id | Name | Category (frame colour) | Prompt |
|---|---|---|---|
| strv121 | Strv 121 | Offensive (orange) | A Swedish Strv 121 (Leopard 2A5-family) main battle tank charging forward through dust, long gun angled slightly toward the viewer, splinter camouflage in green/brown/black, tracks kicking up dirt: unstoppable siege tank. |
| strf9040 | Strf 9040 | Offensive (orange) | A Swedish CV90 (Strf 9040) infantry fighting vehicle at speed, 40 mm autocannon firing a short burst with muzzle flash, splinter camouflage, mud on the hull. |
| rifle | Rifle Section | Offensive (orange) | Four Swedish soldiers in modern M90 camouflage advancing in a tight wedge, rifles raised, one pointing forward, helmets and webbing, determined, heroic low angle. |
| antiarmor | Anti-armor Section | Defensive (blue) | Two soldiers kneeling behind a low earth berm, one shouldering a Carl-Gustaf recoilless rifle with backblast dust, the other spotting with binoculars, M90 camouflage. |
| bunker | Bunker | Defensive (blue) | A squat reinforced concrete and sandbag field bunker with a dark firing slit glowing with muzzle flash, camouflage netting on top, dirt and grass around it, sturdy and imposing. |
| mines | Vehicle Mines | Defensive (blue) | Close-up of three round olive-green anti-vehicle mines half-buried in a dirt road, tank tracks approaching in the blurred background, a tense moment just before. |
| gepard | Gepard | Defensive (blue) | A Gepard anti-aircraft tank with twin 35 mm cannons raised to the sky, radar dish spinning, tracer fire streaking upward, olive drab paint. |
| hind | Mi-24 Hind | Offensive (orange) | A Mi-24 Hind attack helicopter banking low over a field toward the viewer, rocket pods glowing, rotor blur, dark green and tan camouflage, menacing. |
| viggen | AJ 37 Viggen | Strike (gold) | A Saab AJ 37 Viggen strike jet in a low-level pass, canard wings, splinter camouflage, bombs just released below it, afterburner glow, ground rushing past. |
| draken | J 35B Draken | Strike (gold) | A Saab J 35 Draken interceptor with its distinctive double-delta wing climbing steeply, grey finish, vapour trails off the wingtips, a missile streaking ahead toward a distant target. |
| barrage | Artillery Barrage | Strike (gold) | Three artillery shells streaking down from a dark sky toward a target area marked by smoke, the first explosion blooming orange, howitzer muzzle flashes faint on the horizon. |
| coverfire | Covering Fire | Boost (green) | Soldiers firing from behind cover as dense tracer fire and smoke sweep across the field, one soldier waving the others forward under the protective fire, glowing green tracers. |
| jeep | Willys Jeep | Offensive (orange) | A Willys jeep with a mounted machine gun racing over a bump on a dirt track, wheels off the ground, gunner firing, dust spraying, fast and scrappy. |

## Checklist before sending
- The subject is readable as a small thumbnail (squint test).
- No text, letters or frame anywhere in the picture.
- Bottom quarter is calm (it sits behind the name bar).
- All cards look like one set: same light direction, same saturation, same painterly finish.
