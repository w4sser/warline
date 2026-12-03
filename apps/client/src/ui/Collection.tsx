import { useState } from "react";
import { CARDS, CARD_BALANCE, CODEX, getCard } from "@warline/content";
import { GameCard } from "./card/GameCard.tsx";
import { portraitUrl, roleIcon } from "./card/presentation.ts";
import { Icon } from "./kit/components.tsx";
import { STARTER_CARDS, UNLOCK_TRACK, isUnlocked, markSeen, nextUnlock, setUnlockAll, useProfile } from "../profile.ts";

const CAT: Record<string, string> = { offensive: "Offensive", defensive: "Defensive", boost: "Boost", strike: "Strike" };

/** Collection (owner request): card wiki — real history + how the card plays and combines. */
export function Collection({ onClose, embedded }: { onClose?: () => void; embedded?: boolean }) {
  const p = useProfile();
  const [open, setOpen] = useState<string | null>(null);
  const nu = nextUnlock(p);
  const order = [...STARTER_CARDS, ...UNLOCK_TRACK.map((u) => u.cardId)];
  const cards = [...CARDS].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const owned = cards.filter((c) => isUnlocked(p, c.id)).length;

  if (open) return <CardPage id={open} embedded={embedded} onBack={() => setOpen(null)} onOpen={(id) => isUnlocked(p, id) && setOpen(id)} />;

  return (
    <div className={`${embedded ? "ui-page" : "screen"} coll`} data-testid="collection">
      <div className="coll-head">
        {onClose ? (
          <button className="btn back" onClick={onClose} aria-label="Back">
            ‹
          </button>
        ) : (
          <span />
        )}
        <h2 className="title" style={{ fontSize: 24 }}>COLLECTION</h2>
        <span className="count">
          {owned}/{cards.length}
        </span>
      </div>
      {nu && !p.unlockAll && (
        <div className="progress" aria-label="Next unlock">
          <span>
            Next: <b>{getCard(nu.cardId)?.name}</b>
          </span>
          <div className="bar">
            <i style={{ width: `${Math.min(100, (100 * p.points) / nu.at)}%` }} />
          </div>
          <span className="pts">
            {p.points}/{nu.at}
          </span>
        </div>
      )}
      <div className="coll-grid">
        {cards.map((c) => {
          const has = isUnlocked(p, c.id);
          const at = UNLOCK_TRACK.find((u) => u.cardId === c.id)?.at;
          return (
            <GameCard
              key={c.id}
              cardId={c.id}
              variant="library"
              state={{ locked: !has, isNew: p.fresh.includes(c.id) }}
              lockedLabel={at ? `${at} pts` : undefined}
              testId={`coll-${c.id}`}
              onClick={() => {
                if (!has) return;
                markSeen(c.id);
                setOpen(c.id);
              }}
            />
          );
        })}
      </div>
      <p className="note">Win: +2 points · Loss or draw: +1 point. Every match counts.</p>
      <label className="note playtest">
        <input type="checkbox" checked={!!p.unlockAll} onChange={(e) => setUnlockAll(e.target.checked)} /> Playtest: unlock all cards
      </label>
    </div>
  );
}

function CardPage({ id, onBack, onOpen, embedded }: { id: string; onBack: () => void; onOpen: (id: string) => void; embedded?: boolean }) {
  const c = getCard(id)!;
  const e = CODEX[id]!;
  const b = CARD_BALANCE[id]!;
  const label = (x: string) => getCard(x)?.name ?? x;
  return (
    <div className={`${embedded ? "ui-page" : "screen"} coll page`} data-testid="codex-page">
      <div className="coll-head">
        <button className="btn back" onClick={onBack} aria-label="Back">
          ‹
        </button>
        <h2 className="title" style={{ fontSize: 20 }}>{c.name}</h2>
        <span className="count">{b.supply} ◆</span>
      </div>
      <div className="hero">
        <GameCard cardId={id} variant="showcase" tabIndex={-1} />
        <div className="chips">
          <span>{CAT[c.category]}</span>
          <span>{e.type}</span>
        </div>
      </div>
      <section>
        <h3>{e.realName}</h3>
        <p className="meta">
          {e.origin} · {e.inService}
        </p>
        <p>{e.history}</p>
        <table className="facts">
          <tbody>
            {e.facts.map((f) => (
              <tr key={f.label}>
                <th>{f.label}</th>
                <td>{f.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h3>In battle</h3>
        <p>{e.tip}</p>
        <div className="matchups">
          <div>
            <span className="lbl good">Strong vs</span>
            {e.strongVs.map((x) => (
              <button key={x} className="chip" onClick={() => getCard(x) && onOpen(x)}>
                {label(x)}
              </button>
            ))}
          </div>
          <div>
            <span className="lbl bad">Weak vs</span>
            {e.weakVs.map((x) => (
              <button key={x} className="chip" onClick={() => getCard(x) && onOpen(x)}>
                {label(x)}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section>
        <h3>Pairs well with</h3>
        {e.pairsWith.map((pw) => (
          <button key={pw.cardId} className="pair" onClick={() => onOpen(pw.cardId)}>
            {portraitUrl(pw.cardId) ? <img src={portraitUrl(pw.cardId)!} alt="" /> : <span className="pair-fb"><Icon name={roleIcon(getCard(pw.cardId)!)} /></span>}
            <span>
              <b>{label(pw.cardId)}</b>
              <br />
              {pw.why}
            </span>
          </button>
        ))}
      </section>
      <section className="sources">
        <h3>Sources</h3>
        {e.sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
            {s.title}
          </a>
        ))}
      </section>
    </div>
  );
}
