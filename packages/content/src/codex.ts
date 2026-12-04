/**
 * Collection codex (owner request: "almost a wiki of military materiel").
 * Real-world facts are kept short, sourced and verifiable; game facts (role, matchups) are derived
 * from the balance tables and are the game's own design, not history.
 * Sources were checked 2026-12-03. Add a source for every new fact.
 */
export interface CodexEntry {
  /** Real designation / full name. */
  realName: string;
  type: string;
  origin: string;
  /** Short era label, e.g. "1994–2010s". */
  inService: string;
  /** 2–3 sentence history, plain language. */
  history: string;
  /** Key facts shown as a small table. */
  facts: { label: string; value: string }[];
  /** Game: how to use it. */
  tip: string;
  /** Game: cards that work well with it (synergy teaching). */
  pairsWith: { cardId: string; why: string }[];
  strongVs: string[];
  weakVs: string[];
  sources: { title: string; url: string }[];
}

export const CODEX: Record<string, CodexEntry> = {
  strv121: {
    realName: "Stridsvagn 121 (Leopard 2A4)",
    type: "Main battle tank",
    origin: "West Germany, Swedish service",
    inService: "Sweden 1994 – 2010s",
    history:
      "In 1994 Sweden leased 160 used German Leopard 2A4 tanks as a stopgap while 120 new Strv 122 were being built. In Swedish service they got Swedish radios, road lights and camouflage paint. Most were later returned to Germany.",
    facts: [
      { label: "Main gun", value: "120 mm smoothbore" },
      { label: "Number in Sweden", value: "160 (leased)" },
      { label: "Designation", value: "\"12\" = gun calibre in cm" },
    ],
    tip: "Win condition: it ignores troops and drives straight at towers. Escort it so it gets there.",
    pairsWith: [
      { cardId: "coverfire", why: "Shield it while it crosses the bridge." },
      { cardId: "rifle", why: "Infantry clears the anti-armor team it ignores." },
      { cardId: "gepard", why: "Keeps gunships off the push." },
    ],
    strongVs: ["Towers", "Bunker"],
    weakVs: ["antiarmor", "mines", "hind"],
    sources: [
      { title: "Wikipedia: Stridsvagn 122 (Strv 121 section)", url: "https://en.wikipedia.org/wiki/Stridsvagn_122" },
      { title: "GlobalSecurity: Strv Ny", url: "https://www.globalsecurity.org/military/world/europe/strv-ny.htm" },
    ],
  },
  strf9040: {
    realName: "Stridsfordon 9040 (CV9040)",
    type: "Infantry fighting vehicle",
    origin: "Sweden (Hägglunds / Bofors)",
    inService: "1993 – today",
    history:
      "Designed in Sweden from the mid-1980s by FMV, Hägglunds and Bofors. The first production vehicle was handed over on 1 November 1993. The Swedish version carries a 40 mm Bofors autocannon and room for an infantry squad in the back.",
    facts: [
      { label: "Main gun", value: "40 mm Bofors 40/70B" },
      { label: "Top speed", value: "about 70 km/h" },
      { label: "Crew", value: "3 + 8 infantry" },
    ],
    tip: "Shreds infantry and light vehicles. Bring armor or anti-armor for anything heavier.",
    pairsWith: [
      { cardId: "strv121", why: "It kills the infantry that would stop the tank." },
      { cardId: "rifle", why: "A cheap, sturdy front line." },
    ],
    strongVs: ["rifle", "jeep", "antiarmor"],
    weakVs: ["mines", "hind"],
    sources: [
      { title: "Wikipedia: Combat Vehicle 90", url: "https://en.wikipedia.org/wiki/CV90" },
      { title: "Army Recognition: CV9040", url: "https://armyrecognition.com/military-products/army/infantry-fighting-vehicles/tracked-vehicles/cv90-cv9040-sweden-uk" },
    ],
  },
  rifle: {
    realName: "British infantry section (First World War)",
    type: "Infantry",
    origin: "United Kingdom",
    inService: "1914 – 1918",
    history:
      "The card's identity is a British infantry section of the First World War. British infantry of that war were armed mainly with the bolt-action Short Magazine Lee-Enfield (SMLE) rifle, which remained the standard British rifle into the Second World War.",
    facts: [
      { label: "Identity", value: "United Kingdom, WWI" },
      { label: "Standard rifle", value: "SMLE (Lee-Enfield)" },
      { label: "Calibre", value: ".303 British" },
    ],
    tip: "Cheap and flexible. Use them to protect your vehicles from enemy anti-armor teams.",
    pairsWith: [
      { cardId: "strv121", why: "Escorts the tank through infantry." },
      { cardId: "antiarmor", why: "Covers the anti-armor team from enemy infantry." },
    ],
    strongVs: ["antiarmor"],
    weakVs: ["strf9040", "barrage", "bunker"],
    sources: [
      { title: "Wikipedia: Lee–Enfield", url: "https://en.wikipedia.org/wiki/Lee%E2%80%93Enfield" },
      { title: "Imperial War Museums: Short Magazine Lee-Enfield", url: "https://www.iwm.org.uk/collections/item/object/30027432" },
    ],
  },
  antiarmor: {
    realName: "Anti-armor section (modern French infantry)",
    type: "Infantry, anti-tank",
    origin: "France",
    inService: "Modern",
    history:
      "The card's identity is a small modern French infantry team specialised in stopping armored vehicles. The specific weapon system has not been chosen in the game design yet, so no weapon is named here until it is researched and verified.",
    facts: [
      { label: "Identity", value: "France, modern" },
      { label: "Team", value: "Small infantry section" },
      { label: "Weapon system", value: "To be defined" },
    ],
    tip: "Slow, heavy shots that wreck vehicles. Almost harmless against infantry, so keep it guarded.",
    pairsWith: [
      { cardId: "bunker", why: "The bunker holds infantry off while the team kills armor." },
      { cardId: "rifle", why: "Riflemen protect it from enemy infantry." },
    ],
    strongVs: ["strv121", "jeep"],
    weakVs: ["rifle", "strf9040", "barrage"],
    sources: [{ title: "Wikipedia: Anti-tank warfare", url: "https://en.wikipedia.org/wiki/Anti-tank_warfare" }],
  },
  bunker: {
    realName: "Field bunker",
    type: "Fortification",
    origin: "General",
    inService: "Swedish example: 1939–1940s",
    history:
      "Bunkers protect a weapon and its crew behind concrete and earth. In Sweden, the Skåne Line (\"Per Albin Line\") of about 500 km of coastal bunkers was built from 1939 to stop a landing in the south. Many of them are still standing.",
    facts: [
      { label: "Swedish example", value: "Skåne Line, about 500 km" },
      { label: "Built from", value: "1939" },
      { label: "Typical weapon", value: "Machine guns" },
    ],
    tip: "Pins down infantry and light vehicles. Tanks drive straight at it, so add anti-armor.",
    pairsWith: [
      { cardId: "antiarmor", why: "Covers the bunker's weakness against armor." },
      { cardId: "mines", why: "Mines in front of it stop a vehicle rush." },
    ],
    strongVs: ["rifle", "jeep"],
    weakVs: ["strv121", "barrage", "viggen"],
    sources: [
      { title: "Wikipedia: Skåne Line", url: "https://en.wikipedia.org/wiki/Sk%C3%A5ne_Line" },
      { title: "Länsstyrelsen Skåne: Skånelinjen", url: "https://www.lansstyrelsen.se/skane/besoksmal/kulturmiljoprogram/kulturmiljoprogram-omraden/kulturmiljostrak/kulturmiljoprogram-skanelinjen-per-albin-linjen.html" },
    ],
  },
  mines: {
    realName: "Anti-vehicle mines",
    type: "Obstacle",
    origin: "General",
    inService: "First purpose-built: 1920s",
    history:
      "Anti-tank mines carry a much larger charge than anti-personnel mines and are set off by the weight of a vehicle. Early pressure mines mostly broke a tank's tracks, leaving it stuck and exposed to other weapons. Germany's Tellermine of 1929 became the model for many later designs.",
    facts: [
      { label: "Trigger", value: "Vehicle pressure" },
      { label: "Early example", value: "Tellermine 29 (1929)" },
      { label: "Typical effect", value: "Breaks tracks or wheels" },
    ],
    tip: "Lay them on the lane ahead of an enemy vehicle push. Infantry walks right over them.",
    pairsWith: [
      { cardId: "bunker", why: "A layered defence on one lane." },
      { cardId: "antiarmor", why: "Finishes the damaged vehicle." },
    ],
    strongVs: ["strv121", "strf9040", "jeep"],
    weakVs: ["rifle", "antiarmor", "hind"],
    sources: [{ title: "Wikipedia: Anti-tank mine", url: "https://en.wikipedia.org/wiki/Anti-tank_mine" }],
  },
  gepard: {
    realName: "Flakpanzer Gepard",
    type: "Self-propelled anti-aircraft gun",
    origin: "West Germany / Switzerland",
    inService: "1976 – today",
    history:
      "Built on the hull of the Leopard 1 tank, with a turret carrying two 35 mm Oerlikon cannons and its own radar. The first vehicles reached the German Army in December 1976. Decades later it gained new fame shooting down drones in Ukraine.",
    facts: [
      { label: "Guns", value: "2 × 35 mm Oerlikon" },
      { label: "Rate of fire", value: "550 rounds/min per gun" },
      { label: "Hull", value: "Leopard 1" },
    ],
    tip: "Shoots down helicopters and even jets on their pass. Weak against ground units, so protect it.",
    pairsWith: [
      { cardId: "strv121", why: "Covers the tank push against gunships." },
      { cardId: "draken", why: "Two layers of air defence." },
    ],
    strongVs: ["hind", "viggen", "draken"],
    weakVs: ["strf9040", "antiarmor"],
    sources: [
      { title: "Wikipedia: Flakpanzer Gepard", url: "https://en.wikipedia.org/wiki/Flakpanzer_Gepard" },
      { title: "Bundeswehr: Flugabwehrkanonenpanzer Gepard", url: "https://www.bundeswehr.de/de/meldungen/flugabwehrkanonenpanzer-gepard-5400072" },
    ],
  },
  hind: {
    realName: "Mil Mi-24 (NATO: Hind)",
    type: "Attack helicopter",
    origin: "Soviet Union",
    inService: "1972 – today",
    history:
      "Mikhail Mil's idea of a \"flying infantry fighting vehicle\": a heavily armed gunship that could also carry eight soldiers. It first flew on 19 September 1969 and entered Soviet service in 1972. Its crews called it the \"crocodile\".",
    facts: [
      { label: "First flight", value: "19 September 1969" },
      { label: "Troops", value: "up to 8" },
      { label: "Built", value: "about 2,600" },
    ],
    tip: "Ground weapons can't hit it. Push with it until the enemy shows a Gepard or Draken.",
    pairsWith: [
      { cardId: "strv121", why: "Two threats the enemy must answer differently." },
      { cardId: "coverfire", why: "Shield it when anti-air shows up." },
    ],
    strongVs: ["rifle", "antiarmor", "strf9040"],
    weakVs: ["gepard", "draken"],
    sources: [
      { title: "Wikipedia: Mil Mi-24", url: "https://en.wikipedia.org/wiki/Mil_Mi-24" },
      { title: "Czech Ministry of Defence: Mi-24", url: "https://mocr.mo.gov.cz/scripts/detail.php?id=6298" },
    ],
  },
  viggen: {
    realName: "Saab AJ 37 Viggen",
    type: "Attack aircraft",
    origin: "Sweden (Saab)",
    inService: "1971 – 2005",
    history:
      "The first canard aircraft built in large numbers, designed to take off from short stretches of public road. The prototype flew on 8 February 1967 and the AJ 37 attack version entered service on 21 June 1971. Saab built 329 Viggens; Gripen replaced them in 2005.",
    facts: [
      { label: "First flight", value: "8 February 1967" },
      { label: "In service", value: "21 June 1971 (AJ 37)" },
      { label: "Built", value: "329 (all versions)" },
    ],
    tip: "Telegraphed area strike: hits groups that stand still and chips towers. Moving units often escape.",
    pairsWith: [
      { cardId: "strv121", why: "Clear the defenders around the tower the tank is hitting." },
      { cardId: "barrage", why: "Two strikes that finish a weakened tower." },
    ],
    strongVs: ["antiarmor", "rifle", "bunker", "Towers (chip)"],
    weakVs: ["draken", "gepard"],
    sources: [
      { title: "Wikipedia: Saab 37 Viggen", url: "https://en.wikipedia.org/wiki/Saab_37_Viggen" },
      { title: "Aerospaceweb: AJ 37 Viggen", url: "https://aerospaceweb.org/aircraft/attack/viggen/" },
    ],
  },
  draken: {
    realName: "Saab J 35 Draken",
    type: "Interceptor",
    origin: "Sweden (Saab)",
    inService: "1960 – 1998 (Sweden)",
    history:
      "The world's first series-produced fighter with a double delta wing, and Sweden's first aircraft able to fly at twice the speed of sound. It first flew on 25 October 1955 and served in Sweden until 1998, and in Austria until 2005.",
    facts: [
      { label: "First flight", value: "25 October 1955" },
      { label: "Wing", value: "Double delta" },
      { label: "Built", value: "651" },
    ],
    tip: "Shoots down one air target over its point. With no enemy air around it strafes the ground instead.",
    pairsWith: [
      { cardId: "gepard", why: "Layered air defence." },
      { cardId: "strv121", why: "Its gun run clears light escorts in front of the tank." },
    ],
    strongVs: ["hind", "viggen", "jeep"],
    weakVs: ["gepard"],
    sources: [
      { title: "Saab: Draken – 50 years in the air", url: "https://www.saab.com/newsroom/press-releases/2005/draken--50-years-in-the-air" },
      { title: "Wikipedia: Saab 35 Draken", url: "https://en.wikipedia.org/wiki/Saab_35_Draken" },
    ],
  },
  barrage: {
    realName: "Artillery barrage",
    type: "Indirect fire",
    origin: "General",
    inService: "Concept",
    history:
      "A barrage is a concentrated bombardment by artillery onto an area. Barrages were developed to great scale in the First World War, including the \"creeping barrage\" that moved forward ahead of advancing infantry. This card is a generic effect and does not represent one specific gun.",
    facts: [
      { label: "Type", value: "Indirect area fire" },
      { label: "Famous form", value: "Creeping barrage (WWI)" },
      { label: "Specific gun", value: "None (generic effect)" },
    ],
    tip: "A warning, then three impacts. Punishes infantry and bunkers that stay put. Chips towers.",
    pairsWith: [
      { cardId: "strv121", why: "Removes the anti-armor team waiting for your tank." },
      { cardId: "viggen", why: "Stacked chip damage on a tower." },
    ],
    strongVs: ["rifle", "antiarmor", "bunker"],
    weakVs: ["strv121", "Moving units"],
    sources: [{ title: "Wikipedia: Barrage (artillery)", url: "https://en.wikipedia.org/wiki/Barrage_(artillery)" }],
  },
  coverfire: {
    realName: "Covering fire",
    type: "Tactic",
    origin: "General",
    inService: "Modern infantry doctrine",
    history:
      "Covering fire is suppressive fire that protects friendly troops while they move within range of the enemy. It is the heart of \"fire and movement\": one group fires to keep the enemy's heads down while another advances.",
    facts: [
      { label: "Doctrine", value: "Fire and movement" },
      { label: "Effect", value: "Enemy fire suppressed" },
      { label: "Works", value: "Only while it lasts" },
    ],
    tip: "On your half it shields your units (−50 % damage taken). On the enemy half it suppresses theirs (−50 % damage dealt).",
    pairsWith: [
      { cardId: "strv121", why: "Gets the tank across the bridge." },
      { cardId: "hind", why: "Keeps the gunship alive against anti-air." },
    ],
    strongVs: ["Big fights", "bunker"],
    weakVs: ["Lone units"],
    sources: [
      { title: "Wikipedia: Suppressive fire", url: "https://en.wikipedia.org/wiki/Suppressive_fire" },
      { title: "Wikipedia: Fire and movement", url: "https://en.wikipedia.org/wiki/Fire_and_movement" },
    ],
  },
  tiger2: {
    realName: "Panzerkampfwagen Tiger Ausf. B (\"Königstiger\")",
    type: "Heavy tank",
    origin: "Germany",
    inService: "1944 – 1945",
    history:
      "The Tiger II was Germany's heaviest operational tank of the Second World War, designed by Henschel (hull) and Krupp (turret) in 1943. It weighed almost 70 tonnes and carried the long 8.8 cm KwK 43 L/71 gun. About 489 were built; its weight and strained engine and transmission limited what it could achieve.",
    facts: [
      { label: "Main gun", value: "8.8 cm KwK 43 L/71" },
      { label: "Weight", value: "almost 70 t" },
      { label: "Built", value: "about 489" },
      { label: "Crew", value: "5" },
    ],
    tip: "Super-heavy: it costs most of your Supply and crawls, but it flattens what it reaches. Your opponent must answer it — and you are open everywhere else while it rolls.",
    pairsWith: [
      { cardId: "gepard", why: "Keeps gunships off a unit that cannot hit them." },
      { cardId: "coverfire", why: "Halves the damage it takes while it crosses." },
      { cardId: "rifle", why: "A cheap screen against the anti-armor team waiting for it." },
    ],
    strongVs: ["Towers", "bunker", "strv121", "strf9040"],
    weakVs: ["antiarmor", "mines", "hind"],
    sources: [
      { title: "Wikipedia: Tiger II", url: "https://en.wikipedia.org/wiki/Tiger_II" },
      { title: "Tank Encyclopedia: Tiger II (489 built)", url: "https://www.tanks-encyclopedia.com/ww2/germany/panzer-vi_konigstiger.php" },
      { title: "The Tank Museum: King Tiger V2", url: "https://tankmuseum.org/article/king-tiger-v2" },
    ],
  },
  strb90: {
    realName: "Stridsbåt 90 H (CB90)",
    type: "Fast assault craft",
    origin: "Sweden (Dockstavarvet)",
    inService: "1991 –",
    history:
      "Combat Boat 90 was developed for the Swedish Navy by Dockstavarvet to carry and land the Amphibious Corps in the archipelago. \"90\" is the year of acceptance and \"H\" (halv) the half platoon of amphibious infantry it carries. Waterjets let it stop from top speed in about two and a half boat lengths; it has been exported to several navies.",
    facts: [
      { label: "Top speed", value: "about 40 knots" },
      { label: "Length", value: "15.9 m (90 H)" },
      { label: "Carries", value: "half a platoon of amphibious infantry" },
      { label: "Missile", value: "RBS 17 (Swedish Hellfire), used by the amphibious troops" },
    ],
    tip: "River only. Shortly after it hits the water it lands a rifle section on the enemy bank, behind the bridges. Its RBS 17 missile hits vehicles and bunkers far up the bank. Anti-armor and helicopters sink it.",
    pairsWith: [
      { cardId: "rifle", why: "Covers infantry crossing the bridge under its guns." },
      { cardId: "rbs70", why: "Keeps the gunship that hunts boats off it." },
      { cardId: "barrage", why: "Pin the bank, let the boat clean up." },
    ],
    strongVs: ["rifle", "jeep", "bunker"],
    weakVs: ["hind", "antiarmor", "barrage"],
    sources: [
      { title: "Wikipedia: CB90-class fast assault craft", url: "https://en.wikipedia.org/wiki/CB90-class_fast_assault_craft" },
      { title: "Hans Högman: Swedish combat boats", url: "https://www.hhogman.se/combat-boats-1-swe.htm" },
      { title: "Naval News: RBS 17 today, boat-mounted RBS 18 planned for CB 90", url: "https://www.navalnews.com/naval-news/2024/06/sweden-to-get-new-rbs-18-coastal-defence-missile-for-cb-90-combat-boats/" },
    ],
  },
  rbs70: {
    realName: "Robotsystem 70 (RBS 70)",
    type: "Man-portable air-defence system",
    origin: "Sweden (Bofors)",
    inService: "1977 –",
    history:
      "Bofors began developing RBS 70 in 1969 to give the Swedish air defence a low-cost, easy-to-use short-range missile. Instead of homing on heat, the missile rides a laser beam aimed by the operator, which makes it very hard to jam. It entered service in 1977 and has been upgraded through several missile generations.",
    facts: [
      { label: "Guidance", value: "Laser beam riding" },
      { label: "In service", value: "since 1977" },
      { label: "Launcher", value: "Tripod-mounted" },
    ],
    tip: "Air only: it ignores ground units completely, but a helicopter or a strike pass over it is in serious trouble. Keep it behind a screen.",
    pairsWith: [
      { cardId: "rifle", why: "Infantry keeps ground units off the missile team." },
      { cardId: "bunker", why: "Holds the ground while the team watches the sky." },
      { cardId: "strb90", why: "Protects the boat from gunships." },
    ],
    strongVs: ["hind", "hkp4", "viggen", "draken"],
    weakVs: ["rifle", "strf9040", "barrage"],
    sources: [
      { title: "Wikipedia: RBS 70", url: "https://en.wikipedia.org/wiki/RBS_70" },
      { title: "Army Technology: RBS 70", url: "https://www.army-technology.com/projects/rbs70/" },
    ],
  },
  hkp4: {
    realName: "Helikopter 4 (Boeing Vertol 107-II)",
    type: "Tandem-rotor transport helicopter",
    origin: "USA (Boeing Vertol), licence-built in Japan (Kawasaki)",
    inService: "Sweden 1963 – 2011",
    history:
      "Sweden bought Vertol 107 tandem-rotor helicopters from 1963 for both the Air Force (Hkp 4A) and the Navy (Hkp 4B/C), later adding Kawasaki-built examples. They flew search and rescue, anti-submarine and transport missions for 48 years until the last military flight on 1 March 2011.",
    facts: [
      { label: "Rotors", value: "Two (tandem)" },
      { label: "Swedish service", value: "1963 – 2011" },
      { label: "Last flight", value: "1 March 2011" },
    ],
    tip: "Drop two rifle sections anywhere — behind a tower, next to an artillery team. It is defenceless on the way in: one Gepard or RBS 70 on its route and the troops never land.",
    pairsWith: [
      { cardId: "barrage", why: "Soften the landing zone before the troops arrive." },
      { cardId: "tiger2", why: "Opens a second front while the enemy deals with the tank." },
      { cardId: "draken", why: "Clears enemy air so the transport gets through." },
    ],
    strongVs: ["Undefended back lines"],
    weakVs: ["gepard", "rbs70", "draken"],
    sources: [
      { title: "Hans Högman: Helicopters in the Swedish Armed Forces", url: "https://hhogman.se/helicopters-1-swe.htm" },
      { title: "Nordic Rotors: Final landing for the military Vertol 107", url: "https://nordicrotors.com/news/final-landing-for-the-military-vertol-107" },
      { title: "VFS Quarterly Review: HKP 4", url: "https://legacy.vtol.org/qr/October-2023/" },
    ],
  },
  mg58: {
    realName: "Kulspruta 58 (Ksp 58) machine-gun team",
    type: "General-purpose machine gun team",
    origin: "Belgium (FN MAG), licence-built in Sweden",
    inService: "Sweden 1958 –",
    history:
      "The Ksp 58 is the Swedish version of the Belgian FN MAG, adopted in 1958 and made under licence by Carl Gustafs stads gevärsfaktori. It was first chambered for 6.5×55 mm; from the 1970s the Ksp 58 B used 7.62×51 mm NATO. It is still in Swedish service.",
    facts: [
      { label: "Calibre", value: "7.62×51 mm (Ksp 58 B)" },
      { label: "Adopted", value: "1958" },
      { label: "Based on", value: "FN MAG" },
    ],
    tip: "When it stops in contact it digs in: double firepower and longer reach, but it can't move until it has packed up. Put it where the enemy has to come to it.",
    pairsWith: [
      { cardId: "bunker", why: "Two dug-in positions cover a bridgehead." },
      { cardId: "antiarmor", why: "The gun holds infantry, the team stops armor." },
      { cardId: "coverfire", why: "Shields it while it digs in." },
    ],
    strongVs: ["rifle", "jeep", "hkp4"],
    weakVs: ["barrage", "strv121", "tiger2"],
    sources: [
      { title: "Wikipedia: Ksp 58", url: "https://en.wikipedia.org/wiki/Ksp_58" },
      { title: "Hans Högman: Swedish machine guns", url: "https://hhogman.se/machine-guns-swe.htm" },
    ],
  },
  jeep: {
    realName: "Willys MB \"Jeep\"",
    type: "Light utility vehicle",
    origin: "United States",
    inService: "1941 – 1945 (production)",
    history:
      "Over 600,000 were built for the United States and its allies in World War II, making it the world's first mass-produced four-wheel-drive car. General Eisenhower counted it among the most important pieces of equipment of the war.",
    facts: [
      { label: "Built", value: "more than 640,000 (Willys and Ford)" },
      { label: "Engine", value: "Willys \"Go Devil\" 4-cylinder" },
      { label: "Production", value: "1941–1945" },
    ],
    tip: "Fast and cheap. Great for chasing infantry or forcing out the enemy's cards. Dies to anything anti-vehicle.",
    pairsWith: [
      { cardId: "rifle", why: "A cheap fast pressure duo." },
      { cardId: "strv121", why: "Runs ahead and draws fire away from the tank." },
    ],
    strongVs: ["rifle", "antiarmor"],
    weakVs: ["strf9040", "mines", "bunker"],
    sources: [
      { title: "Wikipedia: Willys MB", url: "https://en.wikipedia.org/wiki/Willys_MB" },
      { title: "American GI Museum: Willys MB", url: "https://americangimuseum.org/collections/restored-vehicles/truck-%c2%bc-ton-4x4-willys-mb-jeep-1941-1945/" },
    ],
  },
};
