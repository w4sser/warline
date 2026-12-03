# Aircraft correction / photo provenance v0.1

Status: reference selection and repair brief, not final historical approval or supplied runtime art. Owner specifically asked to use real photographs, not redrawn approximations. The preceding generated Viggen and Draken portraits are NOT photographs and are not cleared for production. Do not reuse them as historical references. Both in-game 3D meshes must be reviewed independently at normal camera scale and in inspection view; current repository geometry was not accessible for inspection here.

## J 35B Draken

Primary museum reference: Flygvapenmuseum object 35220, J 35B, shown with F 18 markings in its preserved condition. Use for exact visible geometry and paint, not automatic certification of the original operational livery or squadron color. Source page: https://digitaltmuseum.se/0210214691072/flygplan . The museum images returned in search show the nose/canopy/intake, not a complete airborne view. Photo rights must be checked on the item page before reuse.
- Photo view: https://ems.dimu.org/image/019EGHiJZuZSG?dimension=1200x1200
- Detail: https://ems.dimu.org/image/019EGHiJZuZWY?dimension=1200x1200

Verified J 35B reference 35221 (F 18 service recorded by Flygvapenmuseum; restored aircraft, not original operational configuration): https://commons.wikimedia.org/wiki/File:FVM.100035.jpg . Photographer Per Björkqvist / Flygvapenmuseum, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ . The pictured museum aircraft lacks the radome and has open canopy; use visible parts only. A complete side view of the restored aircraft at F 18 in 2010 is available at https://commons.wikimedia.org/wiki/File:20100916_IMG_055535-mindrev3.jpg (Tmla, CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/). Direct file: https://upload.wikimedia.org/wikipedia/commons/c/c6/20100916_IMG_055535-mindrev3.jpg . Use for geometry reference; do not ship a derivative without satisfying ShareAlike and attribution. Do not infer operational camo from the restored Acro Deltas scheme.

Authentic historic photo candidate: J 35B 35257, identified as Rudolf 57 in Acro Deltas finish, 1964: https://commons.wikimedia.org/wiki/File:Saab_J_35B_(35257)_1964.jpg . Original: https://upload.wikimedia.org/wikipedia/commons/4/4e/Saab_J_35B_%2835257%29_1964.jpg . Photographer unknown, page lists Swedish public domain but flags international status uncertainty. Confirm distribution rights before runtime use. This is a genuine period photograph, but represents a distinct aerobatic livery, not an ordinary camouflaged base portrait and not verified as the desired Rudolf Röd edition. Do not mislabel it. It is a useful candidate for a separate historical edition after review.

Model QA: compare full silhouette from top, side and front three-quarter photos of the same subtype. Preserve the double-delta outline (distinct inner and outer leading-edge sweep), thin blended wings, compact single-seat canopy, oval side intakes integrated into wing roots, correct fin and radome/tail profile. No canards, extra cockpit, exaggerated rounded fuselage or invented panel details. Keep military paint matte where the chosen photo shows painted surfaces. Natural-metal editions are separate. Verify F 18/Rudolf Röd actual aircraft, period, color and markings before assigning historical metadata. Do not treat 35220's restored camouflage or 35257's Acro Deltas scheme as proof of Rudolf Röd.

## AJ 37 Viggen

Use actual AJ 37 photographs as subtype geometry reference; do not conflate JA, SH, SK or AJS variants. Starting source pages (rights review still needed):
- Identified AJ 37 37057: https://www.airhistory.net/photo/174646/37057
- Flygvapenmuseum archive, two AJ 37 from F 7: https://digitaltmuseum.se/021019698139/tva-flygplan-aj-37-fran-f-7-skaraborgs-flygflottilj-i-roteflygning-flygplanen
- Museum documentation of preserved AJS 37 37108 (not an AJ subtype proof; former AJ upgraded): https://commons.wikimedia.org/wiki/File:Saab_AJS37_Viggen_37108_55_001.jpg
- Historic SH 37 sea/landscape perspective photo (not AJ geometry): https://www.fht.nu/bilder/Flygvapnet/Flygvapennytt/fv_nytt_1_80_37_a.jpg

Model QA: compare canards, main wing planform, intakes, radome, single-seat canopy, fin/tail and underside from multiple authentic subtype-specific angles. Use matte four-color splinter paint only where verified. Omit unverified external stores. Do not invent numbers, roundels or tank geometry. The previous generated pictures are unverified and not actual photos, despite prior wording. Do not retain them as approved historical art.

## Portrait implementation

- Download actual licensed reference photo locally, preserving original file and metadata. No source photo bytes were obtained here: direct retrieval from the container failed. Claude can retrieve it on the local workstation or use an owner-supplied licensed file. Do not use any generated substitute if retrieval fails.
- Pick a genuine J 35B / AJ 37 photo matching the intended base or exact edition; aircraft fully visible, readable, adequate resolution. If possible select an airborne/front-quarter angle; if only documented side view is available, prefer correct photograph over invented camera view. Use only nondestructive color balance, square crop/padding, background handling that leaves aircraft shape, markings, geometry and lighting honest. No AI redraw, hallucinated markings, perspective deformation or fake historical context.
- For actual production photo portrait, record URL, attribution, license terms, changes, variant/individual, date, edition, source size, derived sizes. Follow CARD_TEMPLATE_SPEC v1.0: square source, 1024/512/256 WebP if source supports; no dishonest upscaling claim; full silhouette, 70 CSS px QA; frames/cost/text separate. If exact variant or rights are unresolved, use neutral fallback and mark pending. A genuinely verified photo is preferable to a fake "historical" render. No final replacement portrait or corrected runtime GLB is claimed in this addendum.
