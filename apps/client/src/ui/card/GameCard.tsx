/**
 * One reusable card component (card template v1.0): 3:4 chamfered silhouette, portrait behind a
 * transparent-aperture frame, neutral Supply badge, opaque graphite nameplate. Variants change what
 * is shown, never the card definition. Rarity comes ONLY from an edition — no edition data exists
 * yet, so every card renders the neutral base frame.
 */
import { useState, type ButtonHTMLAttributes } from "react";
import { CARD_BALANCE, getCard } from "@warline/content";
import { Icon } from "../kit/components.tsx";
import { CATEGORY_LABEL, portraitUrl, roleIcon } from "./presentation.ts";

export type CardVariant = "hand" | "deck" | "library" | "collection" | "showcase" | "next";
export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export interface CardUIState {
  selected?: boolean;
  inDeck?: boolean;
  locked?: boolean;
  isNew?: boolean;
  /** Supply-gated (combat): dims without hiding cost or silhouette. */
  affordable?: boolean;
}

type Props = {
  cardId: string;
  variant: CardVariant;
  state?: CardUIState;
  /** Edition rarity. Absent → neutral base frame (no editions exist in this build). */
  rarity?: Rarity;
  lockedLabel?: string;
  testId?: string;
  /** Render as a non-interactive visual (the parent element owns input and the accessible name). */
  presentational?: boolean;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">;

export function GameCard({ cardId, variant, state = {}, rarity, lockedLabel, testId, presentational, ...rest }: Props) {
  const card = getCard(cardId);
  const cost = CARD_BALANCE[cardId]?.supply;
  const [failed, setFailed] = useState(false);
  const src = portraitUrl(cardId, variant === "showcase" || variant === "collection" ? 512 : 256);
  if (!card) {
    return (
      <div className={`gc gc--${variant} gc--missing`} role="img" aria-label="Card data unavailable">
        <span className="gc-face">
          <span className="gc-fallback">?</span>
        </span>
      </div>
    );
  }
  const chip = state.locked ? (lockedLabel ?? "Locked") : state.inDeck ? "In deck" : state.isNew ? "New" : null;
  const label = `${card.name}, ${cost} Supply, ${CATEGORY_LABEL[card.category]}${state.inDeck ? ", in deck" : ""}${state.locked ? `, locked${lockedLabel ? ` (${lockedLabel})` : ""}` : ""}${state.selected ? ", selected" : ""}`;
  const interactive = variant !== "next";
  const body = (
    <>
      <span className="gc-face">
        {src && !failed ? (
          <img className="gc-portrait" src={src} alt="" draggable={false} loading="lazy" decoding="async" onError={() => setFailed(true)} />
        ) : (
          <span className="gc-fallback" data-testid="card-fallback">
            <Icon name={roleIcon(card)} />
          </span>
        )}
        <span className="gc-shade" />
        <span className="gc-plate">
          <span className="gc-name">{card.name}</span>
          <Icon name={roleIcon(card)} className="gc-role" />
        </span>
      </span>
      <svg className="gc-frame" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M9.4 1.5H290.6L298.5 9.4V390.6L290.6 398.5H9.4L1.5 390.6V9.4Z" vectorEffect="non-scaling-stroke" />
        <path className="hl" d="M10 3.5H290L296.5 10V30" vectorEffect="non-scaling-stroke" />
      </svg>
      {cost !== undefined && (
        <span className="gc-cost" aria-hidden="true">
          <b>{cost}</b>
        </span>
      )}
      {chip && variant !== "hand" && variant !== "next" && <span className={`gc-chip${state.locked ? " lock" : ""}`}>{state.locked && <Icon name="meta/locked" />}{chip}</span>}
    </>
  );
  const cls = `gc gc--${variant}${state.selected ? " is-selected" : ""}${state.locked ? " is-locked" : ""}${state.inDeck ? " is-indeck" : ""}${state.affordable === false ? " is-poor" : ""}`;
  if (presentational) {
    return (
      <div className={cls} data-rarity={rarity ?? "base"} aria-hidden="true">
        {body}
      </div>
    );
  }
  if (!interactive) {
    return (
      <div className={cls} data-rarity={rarity ?? "base"} data-card={cardId} role="img" aria-label={`Next: ${card.name}, ${cost} Supply`} data-testid={testId}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" className={cls} data-rarity={rarity ?? "base"} data-card={cardId} aria-label={label} aria-pressed={state.selected ?? undefined} data-testid={testId} {...rest}>
      {body}
    </button>
  );
}
