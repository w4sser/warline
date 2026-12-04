/**
 * Decks (D01–D05): active deck 2×4, deck switcher, card detail, one replacement transaction for
 * both slot-first and library-first flows, search/filter/sort library, coverage warnings, autosave.
 */
import { useMemo, useState } from "react";
import { CARDS, CARD_BALANCE, CODEX, getCard, type CardDef } from "@warline/content";
import { UNLOCK_TRACK, isUnlocked, useProfile } from "../../profile.ts";
import { DECK_IDS, DECK_NAMES, DECK_TEMPLATES, averageSupply, coverage, filterCards, formatAverage, type CategoryFilter, type DeckId, type SortMode } from "../../decks/deckModel.ts";
import type { Decks } from "../../decks/useDecks.ts";
import { BottomSheet, Button, Icon, Notice, Toast } from "../kit/components.tsx";
import { GameCard } from "../card/GameCard.tsx";
import { CATEGORY_LABEL, cardStats, portraitUrl, roleIcon, targetLayers } from "../card/presentation.ts";

type Pick = { kind: "none" } | { kind: "slot"; slot: number } | { kind: "card"; cardId: string };
const CAT_ORDER: CategoryFilter[] = ["all", "offensive", "defensive", "boost", "strike"];
const catLabel = (c: CategoryFilter) => (c === "all" ? "All" : CATEGORY_LABEL[c]);
const REASON: Record<string, string> = { duplicate: "That card is already in this deck.", same_card: "That card is already in this slot.", unknown_card: "Unknown card.", bad_slot: "Pick a deck slot.", invalid: "That change would make the deck invalid." };

export function DecksScreen({ decks }: { decks: Decks }) {
  const profile = useProfile();
  const [detail, setDetail] = useState<{ cardId: string; slot: number | null } | null>(null);
  const [pick, setPick] = useState<Pick>({ kind: "none" });
  const [switcher, setSwitcher] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [sort, setSort] = useState<SortMode>("catalog");
  const [error, setError] = useState<string | null>(null);

  const deck = decks.active;
  const avg = averageSupply(deck);
  const cov = coverage(deck);
  const library = useMemo(() => filterCards(CARDS, { query, category, sort }), [query, category, sort]);
  const unlockAt = (id: string) => UNLOCK_TRACK.find((u) => u.cardId === id)?.at;
  const owned = (id: string) => isUnlocked(profile, id);

  const commit = (slot: number, cardId: string) => {
    const r = decks.replace(slot, cardId);
    if (!r.ok) setError(REASON[r.reason] ?? "Could not change the deck.");
    else setError(null);
    setPick({ kind: "none" });
    setDetail(null);
  };
  const onSlot = (slot: number) => {
    if (pick.kind === "card") return commit(slot, pick.cardId);
    setDetail({ cardId: deck[slot]!, slot });
  };
  const onLibrary = (c: CardDef) => {
    if (pick.kind === "slot") {
      if (deck.includes(c.id) || !owned(c.id)) return setDetail({ cardId: c.id, slot: null });
      return commit(pick.slot, c.id);
    }
    setDetail({ cardId: c.id, slot: deck.indexOf(c.id) >= 0 ? deck.indexOf(c.id) : null });
  };
  const changed = DECK_TEMPLATES[decks.activeId].some((c, i) => deck[i] !== c);

  return (
    <div className="ui-page dk" data-testid="decks">
      <div className="dk-head">
        <button type="button" className="dk-switch" onClick={() => setSwitcher(true)} aria-haspopup="dialog" data-testid="deck-switch">
          <span className="ui-label">Deck</span>
          <span className="nm">{DECK_NAMES[decks.activeId]}</span>
          <Icon name="icons/chevron" className="chev" />
        </button>
        <div className="dk-stats" aria-live="polite">
          <span>
            <b>{deck.length}</b>/8
          </span>
          <span data-testid="avg-supply">
            Avg Supply <b>{formatAverage(avg)}</b>
          </span>
        </div>
      </div>

      {pick.kind !== "none" && (
        <div className="dk-pickbar" role="status" data-testid="pick-bar">
          <span>{pick.kind === "slot" ? `Choose a card to replace ${getCard(deck[pick.slot]!)?.name}` : `Choose a deck slot for ${getCard(pick.cardId)?.name}`}</span>
          <Button variant="quiet" onClick={() => setPick({ kind: "none" })} data-testid="pick-cancel">
            Cancel
          </Button>
        </div>
      )}

      <div className={`dk-grid${pick.kind === "card" ? " targeting" : ""}`} role="list" aria-label="Deck cards" data-testid="deck-grid">
        {deck.map((id, i) => (
          <div role="listitem" key={id}>
            <GameCard cardId={id} variant="deck" state={{ selected: pick.kind === "slot" && pick.slot === i, locked: !owned(id) }} lockedLabel={unlockAt(id) ? `${unlockAt(id)} pts` : undefined} onClick={() => onSlot(i)} testId={`slot-${i}`} />
          </div>
        ))}
      </div>

      {(!cov.air || !cov.armor) && (
        <Notice testId="coverage">
          {!cov.air && <span>No reliable anti-air in this deck (helicopters and jets). </span>}
          {!cov.armor && <span>No dedicated anti-armor in this deck. </span>}
          <span className="ui-muted">A tip, not a rule — the deck is still legal.</span>
        </Notice>
      )}
      {decks.saveError && (
        <Notice kind="err" testId="save-error">
          Couldn't save on this device. Your last saved deck is kept.{" "}
          <button type="button" className="linkbtn" onClick={decks.retrySave}>
            Retry
          </button>
        </Notice>
      )}
      {decks.recovered.length > 0 && <Notice kind="err">Saved data for {decks.recovered.join(", ")} was invalid and has been reset to the starter version.</Notice>}
      {error && <Notice kind="err" testId="deck-error">{error}</Notice>}

      <hr className="ui-sep" />
      <div className="dk-libhead">
        <h2 className="ui-label">Card library</h2>
        <span className="ui-muted">{library.length} cards</span>
      </div>
      <div className="dk-tools">
        <div className="ui-field">
          <Icon name="icons/search" />
          <input type="search" aria-label="Search cards" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="search" />
        </div>
        <Button variant={category === "all" && sort === "catalog" ? "quiet" : "secondary"} onClick={() => setFilterOpen(true)} data-testid="filter" aria-haspopup="dialog">
          <Icon name="icons/filter" />
          {category === "all" ? "Filter" : catLabel(category)}
        </Button>
      </div>
      {library.length === 0 ? (
        <div className="ui-empty" data-testid="library-empty">
          <Icon name="icons/search" />
          <p>No cards match.</p>
          <Button
            variant="secondary"
            onClick={() => {
              setQuery("");
              setCategory("all");
            }}
          >
            Reset filters
          </Button>
        </div>
      ) : (
        <div className="dk-lib" role="list" aria-label="Card library" data-testid="library">
          {library.map((c) => {
            const inDeck = deck.includes(c.id);
            const locked = !owned(c.id);
            return (
              <div role="listitem" key={c.id}>
                <GameCard cardId={c.id} variant="library" state={{ inDeck, locked, isNew: profile.fresh.includes(c.id) }} lockedLabel={unlockAt(c.id) ? `${unlockAt(c.id)} pts` : undefined} onClick={() => onLibrary(c)} testId={`lib-${c.id}`} />
              </div>
            );
          })}
        </div>
      )}
      <Toast text={decks.flash} />

      {/* D02 deck switcher */}
      <BottomSheet open={switcher} title="Select deck" onClose={() => setSwitcher(false)} testId="deck-sheet">
        <div role="radiogroup" aria-label="Decks" className="opt-list">
          {DECK_IDS.map((id: DeckId) => {
            const d = decks.store.decks[id];
            const lockedN = d.filter((c) => !owned(c)).length;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={decks.activeId === id}
                className="ui-option"
                onClick={() => {
                  decks.select(id);
                  setSwitcher(false);
                }}
                data-testid={`deck-${id}`}
              >
                <span className="dk-mini" aria-hidden="true">
                  {d.slice(0, 4).map((c) => {
                    const u = portraitUrl(c, 256);
                    return u ? <img key={c} src={u} alt="" /> : <Icon key={c} name={roleIcon(getCard(c)!)} />;
                  })}
                </span>
                <span className="grow">
                  <span className="t">{DECK_NAMES[id]}</span>
                  <span className="d">
                    Avg Supply {formatAverage(averageSupply(d))}
                    {lockedN > 0 ? ` · ${lockedN} locked card${lockedN > 1 ? "s" : ""}` : ""}
                  </span>
                </span>
                {decks.activeId === id && <Icon name="icons/check" />}
              </button>
            );
          })}
        </div>
        <Button variant="quiet" block disabled={!changed} onClick={() => decks.reset()} data-testid="deck-reset">
          Reset “{DECK_NAMES[decks.activeId]}” to its starter version
        </Button>
      </BottomSheet>

      {/* D05 filter / sort */}
      <BottomSheet open={filterOpen} title="Filter cards" onClose={() => setFilterOpen(false)} testId="filter-sheet">
        <span className="ui-label">Category</span>
        <div className="opt-list" role="radiogroup" aria-label="Category">
          {CAT_ORDER.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={category === c} className="ui-option slim" onClick={() => setCategory(c)} data-testid={`cat-${c}`}>
              <span className="grow">
                <span className="t">{catLabel(c)}</span>
              </span>
              <span className="ui-muted">{c === "all" ? CARDS.length : CARDS.filter((x) => x.category === c).length}</span>
            </button>
          ))}
        </div>
        <span className="ui-label">Sort</span>
        <div className="ui-tabs" role="group" aria-label="Sort">
          <button type="button" className="ui-tab" aria-pressed={sort === "catalog"} onClick={() => setSort("catalog")}>
            Catalog order
          </button>
          <button type="button" className="ui-tab" aria-pressed={sort === "supply"} onClick={() => setSort("supply")} data-testid="sort-supply">
            Supply
          </button>
        </div>
        <Button variant="secondary" block onClick={() => setFilterOpen(false)}>
          Show {library.length} cards
        </Button>
      </BottomSheet>

      {/* D04 card detail */}
      <BottomSheet open={!!detail} title={detail ? (getCard(detail.cardId)?.name ?? "Card") : "Card"} onClose={() => setDetail(null)} testId="card-detail">
        {detail && <CardDetail cardId={detail.cardId} inDeck={deck.includes(detail.cardId)} locked={!owned(detail.cardId)} unlockAt={unlockAt(detail.cardId)} />}
        {detail && owned(detail.cardId) && (
          <div className="dk-actions">
            {detail.slot !== null && deck.includes(detail.cardId) ? (
              <Button
                variant="primary"
                block
                onClick={() => {
                  setPick({ kind: "slot", slot: detail.slot! });
                  setDetail(null);
                }}
                data-testid="detail-replace"
              >
                Replace
              </Button>
            ) : (
              <Button
                variant="primary"
                block
                onClick={() => {
                  setPick({ kind: "card", cardId: detail.cardId });
                  setDetail(null);
                }}
                data-testid="detail-add"
              >
                Replace in deck…
              </Button>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

function CardDetail({ cardId, inDeck, locked, unlockAt }: { cardId: string; inDeck: boolean; locked: boolean; unlockAt?: number }) {
  const c = getCard(cardId)!;
  const layers = targetLayers(cardId);
  const stats = cardStats(cardId);
  return (
    <div className="cd">
      <div className="cd-top">
        <div className="cd-card">
          <GameCard cardId={cardId} variant="collection" state={{ locked, inDeck }} lockedLabel={unlockAt ? `${unlockAt} pts` : undefined} tabIndex={-1} />
        </div>
        <dl className="cd-facts">
          <div>
            <dt>Supply</dt>
            <dd>{CARD_BALANCE[cardId]?.supply}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{CATEGORY_LABEL[c.category]}</dd>
          </div>
          <div>
            <dt>Targets</dt>
            <dd>{layers.length ? layers.join(", ") : "—"}</dd>
          </div>
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="cd-role">{c.role}</p>
      {CODEX[cardId] && (
        <div className="matchups" data-testid="card-matchups">
          <div>
            <span className="lbl good">Strong vs</span>
            {CODEX[cardId]!.strongVs.map((x) => (
              <span key={x} className="chip">{getCard(x)?.name ?? x}</span>
            ))}
          </div>
          <div>
            <span className="lbl bad">Weak vs</span>
            {CODEX[cardId]!.weakVs.map((x) => (
              <span key={x} className="chip">{getCard(x)?.name ?? x}</span>
            ))}
          </div>
        </div>
      )}
      {locked && <Notice>Unlocks at {unlockAt} progress points (win +2, loss or draw +1).</Notice>}
      {!portraitUrl(cardId) && <p className="ui-muted cd-art">No portrait yet — showing the role silhouette.</p>}
    </div>
  );
}
