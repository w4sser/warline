/**
 * Card rules definitions (MVP 12-card pool). Rules data only: no visual/audio assets here.
 * Numeric values live in balance.ts so tuning can change without touching identity data.
 */
export type CardCategory = "offensive" | "defensive" | "boost" | "strike";

/**
 * Behaviour family. Determines which state machine the simulation uses.
 * - ground: autonomous lane unit
 * - emplacement: static deployable with lifetime
 * - mine: static finite visible vehicle-only token
 * - helicopter: persistent low-air lane unit
 * - sortie: fixed-wing single-pass (committed -> warning -> pass -> exit)
 * - effect: bounded area effect with lifetime
 */
export type CardKind = "ground" | "emplacement" | "mine" | "helicopter" | "sortie" | "effect";

/**
 * Where a card may be placed (canonical coordinates, relative to the deploying slot).
 * - ownGround: own-half ground deployment band, not on structures/river
 * - ownArea: own-half area target (effects), may include bridge approaches
 * - enemyGround: enemy-half ground point (ground-attack sorties)
 * - anyAir: any in-bounds point (interception sorties)
 * - anyArea: any in-bounds ground area on either half (Covering Fire: own half = defensive, enemy half = offensive)
 */
export type PlacementRule = "ownGround" | "ownArea" | "enemyGround" | "anyAir" | "anyArea" | "river" | "anyGround";

/** Target layers (bit mask). */
export const Layer = {
  Ground: 1,
  LowAir: 2,
  Sortie: 4,
  Structure: 8,
} as const;

export type UnitClass = "infantry" | "light_vehicle" | "ifv" | "tank" | "aa" | "helicopter" | "jet" | "emplacement" | "token" | "effect";

export interface CardDef {
  id: string;
  name: string;
  category: CardCategory;
  kind: CardKind;
  placement: PlacementRule;
  unitClass: UnitClass;
  /** Layer the deployed object occupies (what can target it). */
  layer: number;
  /** Role label for UI; not a rules multiplier. */
  role: string;
  nation: string | null;
  era: string | null;
}

export const CARDS: readonly CardDef[] = [
  { id: "strv121", name: "Strv 121", category: "offensive", kind: "ground", placement: "ownGround", unitClass: "tank", layer: Layer.Ground, role: "Win condition: ignores troops, drives at towers", nation: "Sweden", era: "Post-Cold War" },
  { id: "strf9040", name: "Strf 9040", category: "offensive", kind: "ground", placement: "ownGround", unitClass: "ifv", layer: Layer.Ground, role: "Anti-infantry / light vehicle support", nation: "Sweden", era: "Post-Cold War" },
  { id: "rifle", name: "Rifle Section", category: "offensive", kind: "ground", placement: "ownGround", unitClass: "infantry", layer: Layer.Ground, role: "Cheap presence and screen", nation: "United Kingdom", era: "WWI" },
  { id: "antiarmor", name: "Anti-armor Section", category: "defensive", kind: "ground", placement: "ownGround", unitClass: "infantry", layer: Layer.Ground, role: "Efficient armor counter", nation: "France", era: "Modern" },
  { id: "bunker", name: "Bunker", category: "defensive", kind: "emplacement", placement: "ownGround", unitClass: "emplacement", layer: Layer.Ground, role: "Stationary ground defense", nation: null, era: null },
  { id: "mines", name: "Vehicle Mines", category: "defensive", kind: "mine", placement: "ownGround", unitClass: "token", layer: 0, role: "Visible anti-vehicle denial", nation: null, era: null },
  { id: "gepard", name: "Gepard", category: "defensive", kind: "ground", placement: "ownGround", unitClass: "aa", layer: Layer.Ground, role: "Ground air defense", nation: "Germany", era: "Cold War" },
  { id: "hind", name: "Mi-24 Hind", category: "offensive", kind: "helicopter", placement: "ownGround", unitClass: "helicopter", layer: Layer.LowAir, role: "Persistent anti-light-ground gunship", nation: "Soviet Union", era: "Cold War" },
  { id: "viggen", name: "AJ 37 Viggen", category: "strike", kind: "sortie", placement: "anyAir", unitClass: "jet", layer: Layer.Sortie, role: "One telegraphed area strike; chips towers", nation: "Sweden", era: "Cold War" },
  { id: "draken", name: "J 35B Draken", category: "strike", kind: "sortie", placement: "anyAir", unitClass: "jet", layer: Layer.Sortie, role: "Intercepts one air target; gun run on ground if no air", nation: "Sweden", era: "Cold War" },
  { id: "barrage", name: "Artillery Barrage", category: "strike", kind: "effect", placement: "anyArea", unitClass: "effect", layer: 0, role: "Telegraphed area shelling: punishes clustered or stationary groups", nation: null, era: null },
  { id: "coverfire", name: "Covering Fire", category: "boost", kind: "effect", placement: "anyArea", unitClass: "effect", layer: 0, role: "Protect your units: shield own troops (own half) or suppress enemies (enemy half)", nation: null, era: null },
  { id: "tiger2", name: "Tiger II", category: "offensive", kind: "ground", placement: "ownGround", unitClass: "tank", layer: Layer.Ground, role: "Super-heavy: very slow, huge armor; must be answered", nation: "Germany", era: "WWII" },
  { id: "strb90", name: "Strb 90", category: "offensive", kind: "ground", placement: "river", unitClass: "light_vehicle", layer: Layer.Ground, role: "River only: lands a rifle section on the enemy bank, missiles vehicles", nation: "Sweden", era: "Post-Cold War" },
  { id: "rbs70", name: "RBS 70", category: "defensive", kind: "ground", placement: "ownGround", unitClass: "infantry", layer: Layer.Ground, role: "Missile team: shoots down helicopters and aircraft, nothing else", nation: "Sweden", era: "Cold War" },
  { id: "hkp4", name: "Hkp 4", category: "offensive", kind: "helicopter", placement: "anyGround", unitClass: "helicopter", layer: Layer.LowAir, role: "Flies two rifle sections to any point — if it survives the trip", nation: "Sweden", era: "Cold War" },
  { id: "mg58", name: "Ksp 58 Team", category: "defensive", kind: "ground", placement: "ownGround", unitClass: "infantry", layer: Layer.Ground, role: "Machine-gun team: digs in when it stops — double firepower, can't move", nation: "Sweden", era: "Cold War" },
  { id: "jeep", name: "Willys Jeep", category: "offensive", kind: "ground", placement: "ownGround", unitClass: "light_vehicle", layer: Layer.Ground, role: "Fast inexpensive lane pressure", nation: "USA", era: "WWII" },
];

const BY_ID = new Map(CARDS.map((c) => [c.id, c]));

export function getCard(id: string): CardDef | undefined {
  return BY_ID.get(id);
}

export function isCardId(id: unknown): id is string {
  return typeof id === "string" && BY_ID.has(id);
}

/** Prototype decks from the design brief (MVP). */
export const STARTER_DECKS = {
  combinedArms: ["strv121", "barrage", "rifle", "antiarmor", "gepard", "hind", "viggen", "coverfire"],
  counterTempo: ["strv121", "rifle", "antiarmor", "bunker", "mines", "gepard", "draken", "barrage"],
} as const satisfies Record<string, readonly string[]>;

export const DECK_SIZE = 8;
export const HAND_SIZE = 4;

export function validateDeck(deck: unknown): deck is string[] {
  if (!Array.isArray(deck) || deck.length !== DECK_SIZE) return false;
  const seen = new Set<string>();
  for (const id of deck) {
    if (!isCardId(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}
