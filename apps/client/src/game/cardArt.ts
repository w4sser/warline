import { portraitFor } from "./portraits.ts";
import { portraitUrl } from "../ui/card/presentation.ts";

/**
 * Illustrated card art (owner request: epic cards, generated externally, e.g. with ChatGPT).
 * Drop `<cardId>.webp` (or .png) into apps/client/public/cards/ and list the id here; anything not
 * listed falls back to the procedural portrait so a missing file never breaks the HUD.
 * Brief and prompts: docs/art/CARD_ART_BRIEF.md
 */
export const ILLUSTRATED: Record<string, "webp" | "png"> = {};

export function cardArt(cardId: string): string | undefined {
  const ext = ILLUSTRATED[cardId];
  if (ext) return `${import.meta.env.BASE_URL}cards/${cardId}.${ext}`;
  return portraitUrl(cardId) ?? portraitFor(cardId);
}
