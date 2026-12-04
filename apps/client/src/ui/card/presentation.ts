/**
 * Card presentation view-model (card template v1.0 §7). Everything gameplay-related is DERIVED from
 * the shared content package (names, costs, categories, authored weapon/sortie tables). Nothing here
 * is a second source of truth for gameplay.
 */
import { CARD_BALANCE, CARDS, MINES, SORTIES, WEAPONS, getCard, type CardDef } from "@warline/content";

export type CategoryLabel = "Offensive" | "Defensive" | "Boosts" | "Strikes";
export const CATEGORY_LABEL: Record<CardDef["category"], CategoryLabel> = { offensive: "Offensive", defensive: "Defensive", boost: "Boosts", strike: "Strikes" };

/** Portraits available as local runtime files (see public/cards/portraits/manifest.json). */
const PORTRAITS = new Set(["strv121", "strf9040", "rifle", "bunker", "gepard", "hind", "draken", "jeep", "tiger2", "antiarmor", "mines", "viggen", "barrage", "coverfire", "strb90", "rbs70", "hkp4", "mg58"]);
export function portraitUrl(cardId: string, size: 256 | 512 = 256): string | null {
  return PORTRAITS.has(cardId) ? `${import.meta.env.BASE_URL}cards/portraits/${cardId}/base-${size}.webp` : null;
}
export const PORTRAIT_STATUS = "Temporary generated candidate art — not verified, not a model render.";

/** Role glyph (handoff kit roles/*.svg), keyed by authored unit class / card. */
export function roleIcon(c: CardDef): string {
  if (c.id === "antiarmor") return "roles/anti-armor";
  if (c.id === "barrage") return "roles/artillery";
  if (c.id === "coverfire") return "roles/boost";
  if (c.id === "strb90") return "roles/naval";
  if (c.id === "rbs70") return "roles/air-defense";
  switch (c.unitClass) {
    case "tank": return "roles/armor";
    case "ifv": return "roles/ifv";
    case "infantry": return "roles/infantry";
    case "light_vehicle": return "roles/light-vehicle";
    case "aa": return "roles/air-defense";
    case "helicopter": return "roles/helicopter";
    case "jet": return c.id === "viggen" ? "roles/strike" : "roles/jet";
    case "emplacement": return "roles/bunker";
    case "token": return "roles/mines";
    default: return "roles/support";
  }
}

export type TargetLayer = "Ground" | "Air" | "Towers" | "Units (effect)";
/** What a card can hit, from the authored weapon / sortie / mine tables. */
export function targetLayers(cardId: string): TargetLayer[] {
  const w = WEAPONS[cardId];
  const out = new Set<TargetLayer>();
  if (w) {
    const d = w.damage as Record<string, number | undefined>;
    if ((d.infantry ?? 0) > 0 || (d.light ?? 0) > 0 || (d.armor ?? 0) > 0) out.add("Ground");
    if ((d.air ?? 0) > 0) out.add("Air");
    if ((d.structure ?? 0) > 0) out.add("Towers");
  }
  const s = SORTIES[cardId];
  if (s?.role === "strike") (out.add("Ground"), out.add("Towers"));
  if (s?.role === "intercept") {
    out.add("Air");
    if (s.strafe) out.add("Ground");
  }
  if (cardId === "mines" && MINES.damage > 0) out.add("Ground");
  if (cardId === "barrage") (out.add("Ground"), out.add("Towers"));
  if (cardId === "coverfire") out.add("Units (effect)");
  return [...out];
}

/** Authored "what it is" stats worth showing (no invented attributes). */
export function cardStats(cardId: string): { label: string; value: string }[] {
  const b = CARD_BALANCE[cardId];
  const out: { label: string; value: string }[] = [];
  if (!b) return out;
  const card = getCard(cardId);
  if (b.hp > 1 && card && card.kind !== "effect" && card.kind !== "mine") out.push({ label: "Hit points", value: String(b.hp) });
  const w = WEAPONS[cardId];
  if (w) out.push({ label: "Range", value: `${w.range} m` });
  if (b.lifetimeTicks && card?.kind === "effect") out.push({ label: "Duration", value: `${(b.lifetimeTicks / 20).toFixed(1)} s` });
  return out;
}

export function allCards(): readonly CardDef[] {
  return CARDS;
}
