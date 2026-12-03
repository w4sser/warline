import { useEffect, useState } from "react";
import { CARDS, CARD_BALANCE, DECK_SIZE, STARTER_DECKS, validateDeck } from "@warline/content";
import { cardArt } from "../game/cardArt.ts";
import { STARTER_CARDS, isUnlocked, useProfile } from "../profile.ts";

/** Deck choice (owner request): two presets or a custom 8-card deck, remembered on this device. */
export type DeckChoice = "starter" | "combinedArms" | "counterTempo" | "custom";
const LABEL: Record<DeckChoice, string> = { starter: "Starter", combinedArms: "Combined Arms", counterTempo: "Counter & Tempo", custom: "My deck" };
const PRESETS: Record<Exclude<DeckChoice, "custom">, readonly string[]> = { starter: STARTER_CARDS, combinedArms: STARTER_DECKS.combinedArms, counterTempo: STARTER_DECKS.counterTempo };

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useDeck() {
  const profile = useProfile();
  const [choice, setChoice] = useState<DeckChoice>(() => load("warline.deckChoice", "starter"));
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
  const deck = choice === "custom" ? custom : [...PRESETS[choice]];
  // Only unlocked cards can be played (local profile).
  const allOwned = deck.every((c) => isUnlocked(profile, c));
  return { choice, setChoice, custom, setCustom, deck, valid: validateDeck(deck) && allOwned, owned: (c: string) => isUnlocked(profile, c), presetOwned: (k: DeckChoice) => k === "custom" || PRESETS[k].every((c) => isUnlocked(profile, c)) };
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
          <button key={k} className={d.choice === k ? "on" : ""} data-testid={`deck-${k}`} disabled={!d.presetOwned(k)} title={d.presetOwned(k) ? "" : "Unlock its cards first"} onClick={() => {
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
            <img key={c} src={cardArt(c)} alt={c} title={CARDS.find((x) => x.id === c)?.name} />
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
              const owned = d.owned(c.id);
              return (
                <button key={c.id} className={`dcard ${on ? "on" : ""}${owned ? "" : " locked"}`} data-testid={`pick-${c.id}`} onClick={() => toggle(c.id)} disabled={!owned || (!on && d.custom.length >= DECK_SIZE)}>
                  <img src={cardArt(c.id)} alt="" draggable={false} />
                  <span className="cost">{CARD_BALANCE[c.id]?.supply}</span>
                  <span className="nm">{c.name}</span>
                </button>
              );
            })}
          </div>
          <button className="btn" disabled={!d.valid} onClick={() => setEditing(false)}>
            {d.valid ? "Done" : d.custom.length < DECK_SIZE ? `Pick ${DECK_SIZE - d.custom.length} more` : "Remove locked cards"}
          </button>
        </div>
      )}
    </div>
  );
}
