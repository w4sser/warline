import { CARD_BALANCE, getCard } from "@warline/content";
import { cardArt } from "../game/cardArt.ts";
import type { PointerEvent as RPointerEvent } from "react";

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

const CAT: Record<string, string> = { offensive: "OFF", defensive: "DEF", boost: "BOOST", strike: "STRIKE" };

export function CardView({ cardId, poor, selected, onPointerDown }: { cardId: string; poor?: boolean; selected?: boolean; onPointerDown?: (e: RPointerEvent<HTMLDivElement>) => void }) {
  const c = getCard(cardId);
  const cost = CARD_BALANCE[cardId]?.supply ?? 0;
  return (
    <div className={`card${poor ? " poor" : ""}${selected ? " sel" : ""}`} data-card={cardId} data-cat={c?.category} onPointerDown={onPointerDown} role="button" aria-label={`${c?.name} cost ${cost}`}>
      <img src={cardArt(cardId)} alt="" draggable={false} />
      <i className="shine" />
      <span className="cat">{c ? CAT[c.category] : ""}</span>
      <span className="nm">{c?.name}</span>
      <span className="cost">{cost}</span>
    </div>
  );
}

export function Hud(p: HudProps) {
  return (
    <>
      <div className="hud-top">
        <div className="side">
          <i className="own-mark blue" aria-label="your side" />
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
          <i className="own-mark red" aria-label="enemy side" />
        </div>
      </div>
      <div className="hud-bottom">
        <div className="next">
          NEXT
          {p.next && <CardView cardId={p.next} poor={false} />}
        </div>
        <div className="hand" data-testid="hand">
          {p.hand.map((id, i) => (
            <CardView key={`${i}-${id}`} cardId={id} poor={(CARD_BALANCE[id]?.supply ?? 99) > p.supply} selected={p.selected === id} onPointerDown={(e) => p.onCardPointerDown?.(e, id)} />
          ))}
        </div>
        <div className="supply" data-testid="supply">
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
