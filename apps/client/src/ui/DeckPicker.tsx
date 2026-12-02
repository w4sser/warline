import { useEffect, useState } from "react";
import { CARDS, CARD_BALANCE, DECK_SIZE, STARTER_DECKS, validateDeck } from "@warline/content";
import { portraitFor } from "../game/portraits.ts";

/** Deck choice (owner request): two presets or a custom 8-card deck, remembered on this device. */
export type DeckChoice = "combinedArms" | "counterTempo" | "custom";
const LABEL: Record<DeckChoice, string> = { combinedArms: "Combined Arms", counterTempo: "Counter & Tempo", custom: "My deck" };

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useDeck() {
  const [choice, setChoice] = useState<DeckChoice>(() => load("warline.deckChoice", "combinedArms"));
  const [custom, setCustom] = useState<string[]>(() => {
    const d = load<unknown>("warline.customDeck", null);
    return validateDeck(d) ? d : [...STARTER_DECKS.combinedArms];
  });
  useEffect(() => {
    try {
      localStorage.setItem("warline.deckChoice", JSON.stringify(choice));
      localStorage.setItem("warline.customDeck", JSON.stringify(custom));
    } catch {
      /* private mode */
    }
  }, [choice, custom]);
  const deck = choice === "custom" ? custom : [...STARTER_DECKS[choice]];
  return { choice, setChoice, custom, setCustom, deck, valid: validateDeck(deck) };
}

export function DeckPicker({ d }: { d: ReturnType<typeof useDeck> }) {
  const [editing, setEditing] = useState(false);
  const avg = d.deck.reduce((a, c) => a + (CARD_BALANCE[c]?.supply ?? 0), 0) / Math.max(1, d.deck.length);
  const toggle = (id: string) => {
    if (d.custom.includes(id)) d.setCustom(d.custom.filter((c) => c !== id));
    else if (d.custom.length < DECK_SIZE) d.setCustom([...d.custom, id]);
  };
  return (
    <div className="deckpick">
      <div className="seg" role="tablist" aria-label="Deck">
        {(Object.keys(LABEL) as DeckChoice[]).map((k) => (
          <button key={k} className={d.choice === k ? "on" : ""} data-testid={`deck-${k}`} onClick={() => {
              setEditing(k === "custom" && (d.choice === "custom" ? !editing : true));
              d.setChoice(k);
            }}>
            {LABEL[k]}
          </button>
        ))}
      </div>
      {!editing && (
        <div className="deckrow" onClick={() => d.choice === "custom" && setEditing(true)}>
          {d.deck.map((c) => (
            <img key={c} src={portraitFor(c)} alt={c} title={CARDS.find((x) => x.id === c)?.name} />
          ))}
          <span className="avg">⌀ {avg.toFixed(1)}</span>
        </div>
      )}
      {editing && d.choice === "custom" && (
        <div className="deckedit" data-testid="deck-editor">
          <p className="note">
            Pick {DECK_SIZE} cards · {d.custom.length}/{DECK_SIZE} · ⌀ {avg.toFixed(1)} Supply
          </p>
          <div className="deckgrid">
            {CARDS.map((c) => {
              const on = d.custom.includes(c.id);
              return (
                <button key={c.id} className={`dcard ${on ? "on" : ""}`} data-testid={`pick-${c.id}`} onClick={() => toggle(c.id)} disabled={!on && d.custom.length >= DECK_SIZE}>
                  <img src={portraitFor(c.id)} alt="" draggable={false} />
                  <span className="cost">{CARD_BALANCE[c.id]?.supply}</span>
                  <span className="nm">{c.name}</span>
                </button>
              );
            })}
          </div>
          <button className="btn" disabled={!d.valid} onClick={() => setEditing(false)}>
            {d.valid ? "Done" : `Pick ${DECK_SIZE - d.custom.length} more`}
          </button>
        </div>
      )}
    </div>
  );
}
