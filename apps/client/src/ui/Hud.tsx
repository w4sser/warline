import { CARD_BALANCE, getCard } from "@warline/content";
import type { PointerEvent as RPointerEvent } from "react";
import { GameCard } from "./card/GameCard.tsx";
import { Icon } from "./kit/components.tsx";

export interface HudProps {
  ownName: string;
  enemyName: string;
  timer: string;
  overtime: boolean;
  outposts: [number, number];
  hand: string[];
  next: string | null;
  supply: number;
  supplyPartial: number;
  selected: string | null;
  onCardPointerDown?: (e: RPointerEvent<HTMLDivElement>, cardId: string) => void;
}

/** Hand / next card: the shared GameCard visual inside the HUD's input wrapper (drag contract unchanged). */
export function CardView({ cardId, poor, selected, next, onPointerDown }: { cardId: string; poor?: boolean; selected?: boolean; next?: boolean; onPointerDown?: (e: RPointerEvent<HTMLDivElement>) => void }) {
  const c = getCard(cardId);
  const cost = CARD_BALANCE[cardId]?.supply ?? 0;
  return (
    <div
      className={`card hcard${poor ? " poor" : ""}${selected ? " sel" : ""}`}
      data-card={cardId}
      data-cat={c?.category}
      onPointerDown={onPointerDown}
      role={next ? "img" : "button"}
      aria-label={`${next ? "Next: " : ""}${c?.name}, ${cost} Supply${poor ? ", not enough Supply" : ""}`}
    >
      <GameCard cardId={cardId} variant={next ? "next" : "hand"} state={{ selected, affordable: !poor }} presentational />
    </div>
  );
}

export function Hud(p: HudProps) {
  return (
    <>
      <div className="hud-top">
        <div className="side">
          <Icon name="hud/friendly" className="tm f" />
          <span className="n">{p.ownName}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
          <div className={`timer${p.overtime ? " ot" : ""}`}>
            <span className="lbl">{p.overtime ? "SUDDEN DEATH" : "MATCH TIME"}</span>
            <span className="t" data-testid="timer">{p.timer}</span>
          </div>
          <span className="ops" title="Outposts destroyed">
            OUTPOSTS {p.outposts[0]} – {p.outposts[1]}
          </span>
        </div>
        <div className="side right">
          <span className="n">{p.enemyName}</span>
          <Icon name="hud/enemy" className="tm e" />
        </div>
      </div>
      <div className="hud-bottom">
        <div className="next">
          NEXT
          {p.next && <CardView cardId={p.next} next />}
        </div>
        <div className="hand" data-testid="hand">
          {p.hand.map((id, i) => (
            <CardView key={`${i}-${id}`} cardId={id} poor={(CARD_BALANCE[id]?.supply ?? 99) > p.supply} selected={p.selected === id} onPointerDown={(e) => p.onCardPointerDown?.(e, id)} />
          ))}
        </div>
        <div className="supply" data-testid="supply">
          <Icon name="icons/supply" className="sglyph" />
          <span>SUPPLY</span>
          <span className="val">
            {p.supply}/10
          </span>
          <div className="segs">
            {Array.from({ length: 10 }, (_, i) => (
              <i key={i} className={i < p.supply ? "full" : ""}>
                {i === p.supply && p.supplyPartial > 0 ? <b style={{ width: `${Math.round(p.supplyPartial * 100)}%` }} /> : null}
              </i>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export function formatTicks(ticks: number, tickRate: number): string {
  const s = Math.ceil(ticks / tickRate);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
