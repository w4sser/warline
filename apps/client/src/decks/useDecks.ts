import { useCallback, useEffect, useRef, useState } from "react";
import { DECK_TEMPLATES, loadStore, replaceCard, saveStore, type BattleMode, type DeckId, type DeckStoreV2, type ReplaceResult } from "./deckModel.ts";

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Deck state for the session. Valid edits autosave; if a write fails the in-memory deck is kept,
 * the UI shows a retry, and we never report success.
 */
export function useDecks() {
  const initial = useRef(loadStore(storage()));
  const [store, setStore] = useState<DeckStoreV2>(initial.current.store);
  const [recovered] = useState<string[]>(initial.current.recovered);
  const [saveError, setSaveError] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const persist = useCallback((next: DeckStoreV2, message: string | null) => {
    setStore(next);
    const ok = saveStore(storage(), next);
    setSaveError(!ok);
    if (ok && message) {
      setFlash(message);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setFlash(null), 1600);
    }
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const select = (id: DeckId) => persist({ ...store, activeDeckId: id }, null);
  const setMode = (m: BattleMode) => persist({ ...store, lastMode: m }, null);
  const replace = (slot: number, cardId: string): ReplaceResult => {
    const r = replaceCard(store.decks[store.activeDeckId], slot, cardId);
    if (r.ok) persist({ ...store, decks: { ...store.decks, [store.activeDeckId]: r.deck } }, "Deck saved");
    return r;
  };
  const reset = () => persist({ ...store, decks: { ...store.decks, [store.activeDeckId]: [...DECK_TEMPLATES[store.activeDeckId]] } }, "Deck reset");
  const retrySave = () => persist(store, "Deck saved");

  return { store, active: store.decks[store.activeDeckId], activeId: store.activeDeckId, select, setMode, replace, reset, retrySave, saveError, flash, recovered };
}
export type Decks = ReturnType<typeof useDecks>;
