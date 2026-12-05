/**
 * Battle home (B01) + mode sheet (B02) + private battle sheet (B04). Every action goes through the
 * real NetSession; connection and errors shown here are the actual network state.
 */
import { useState } from "react";
import { TEMPO_PRESETS, getCard, type TempoPreset } from "@warline/content";
import type { NetSession } from "../../net/session.ts";
import { autoBotLevel, isUnlocked, useProfile, type BotLevel } from "../../profile.ts";
import { DECK_NAMES, averageSupply, formatAverage, type BattleMode } from "../../decks/deckModel.ts";
import type { Decks } from "../../decks/useDecks.ts";
import { BottomSheet, Button, Icon, Notice } from "../kit/components.tsx";
import { portraitUrl, roleIcon } from "../card/presentation.ts";

const LEVELS: ("auto" | BotLevel)[] = ["auto", "easy", "normal", "hard"];
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Friendly text for real server/transport errors (never invents success). */
export function describeError(raw: string | null): string | null {
  if (!raw) return null;
  const r = raw.toLowerCase();
  if (r.includes("not found") || r.includes("4212") || r.includes("invalid room")) return "Room not found. Check the code and try again.";
  if (r.includes("locked") || r.includes("full")) return "That room is full or already in a match.";
  if (r.includes("version") || r.includes("protocol")) return "Version mismatch with the server. Reload the page.";
  if (r.includes("deck")) return "The server rejected this deck. Pick a valid deck in Decks.";
  if (r.includes("fetch") || r.includes("network") || r.includes("connect") || r.includes("websocket") || r.includes("failed")) return "Could not reach the game server. Check your connection and retry.";
  return `Could not join: ${raw}`;
}

export function BattleHome({ session, decks, name, onOpenDecks }: { session: NetSession; decks: Decks; name: string; onOpenDecks: () => void }) {
  const profile = useProfile();
  const [modeOpen, setModeOpen] = useState(false);
  // Invite links (?join=CODE) open the private battle sheet with the code filled in.
  const [privOpen, setPrivOpen] = useState(() => new URLSearchParams(location.search).has("join"));
  const [botChoice, setBotChoice] = useState<"auto" | BotLevel>(() => {
    try {
      const v = localStorage.getItem("warline.botLevel");
      return v === "easy" || v === "normal" || v === "hard" ? v : "auto";
    } catch {
      return "auto";
    }
  });
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get("join") ?? "");
  const [lastAction, setLastAction] = useState<null | (() => void)>(null);

  const [tempo, setTempoState] = useState<TempoPreset>(() => {
    try {
      const t = localStorage.getItem("warline.tempo");
      return t === "fast_units" || t === "fast_supply" ? t : "standard";
    } catch {
      return "standard";
    }
  });
  const setTempo = (t: TempoPreset) => {
    setTempoState(t);
    try {
      localStorage.setItem("warline.tempo", t);
    } catch {
      /* storage unavailable: keep for this session */
    }
  };
  const mode = privOpen ? "private" : decks.store.lastMode;
  const level: BotLevel = botChoice === "auto" ? autoBotLevel(profile) : botChoice;
  const deck = decks.active;
  const lockedCards = deck.filter((c) => !isUnlocked(profile, c));
  // Owner 2026-12-05 (fairness): every card is available in PvP; unlocks gate bot battles only.
  const deckOk = mode !== "bot" || lockedCards.length === 0;
  const busy = session.status === "connecting";
  const err = session.status === "error" ? describeError(session.error) : null;

  const pickLevel = (l: "auto" | BotLevel) => {
    setBotChoice(l);
    try {
      localStorage.setItem("warline.botLevel", l);
    } catch {
      /* preference only */
    }
  };
  const run = (fn: () => void) => {
    setLastAction(() => fn);
    fn();
  };
  const startBot = () => run(() => void session.createRoom("bot", [...deck], name || undefined, level, tempo).catch(() => {}));
  const create = () => run(() => void session.createRoom("private", [...deck], name || undefined, undefined, tempo).catch(() => {}));
  const join = () => run(() => void session.joinRoom(code, [...deck], name || undefined).catch(() => {}));

  const onBattle = () => {
    if (busy || !deckOk) return;
    if (mode === "bot") startBot();
    else setPrivOpen(true);
  };
  const modeLabel = (mode === "bot" ? `Vs Bot · ${cap(level)}${botChoice === "auto" ? " (auto)" : ""}` : "Private Battle") + (tempo !== "standard" ? ` · ${TEMPO_PRESETS[tempo].label}` : "");
  const hero = portraitUrl("strv121", 512);

  return (
    <div className="ui-page bh">
      <section className="bh-hero" aria-label="Arena">
        {hero && <img src={hero} alt="" className="bh-hero-img" />}
        <div className="bh-hero-shade" />
        <div className="bh-title">
          <Icon name="brand/emblem" className="bh-emblem" />
          <h1>WARLINE</h1>
        </div>
        <div className="bh-arena">
          <span className="rule" />
          <span>WARLINE Arena</span>
          <span className="rule" />
        </div>
      </section>

      <button type="button" className="ui-row" onClick={onOpenDecks} data-testid="home-deck">
        <span className="bh-mini" aria-hidden="true">
          {deck.slice(0, 4).map((c) => {
            const u = portraitUrl(c, 256);
            return u ? <img key={c} src={u} alt="" /> : <i key={c}><Icon name={roleIcon(getCard(c)!)} /></i>;
          })}
        </span>
        <span className="grow">
          <span className="k">Active deck</span>
          <span className="v">
            {DECK_NAMES[decks.activeId]} · Avg {formatAverage(averageSupply(deck))}
          </span>
        </span>
        <Icon name="icons/chevron" className="chev" />
      </button>
      <button type="button" className="ui-row" onClick={() => setModeOpen(true)} data-testid="mode" aria-haspopup="dialog">
        <Icon name={mode === "bot" ? "nav/battle" : "icons/copy"} />
        <span className="grow">
          <span className="k">Mode</span>
          <span className="v">{modeLabel}</span>
        </span>
        <Icon name="icons/chevron" className="chev" />
      </button>

      {!deckOk && (
        <Notice kind="err" testId="deck-invalid">
          <b>{DECK_NAMES[decks.activeId]}</b> has cards you haven't unlocked for bot battles yet ({lockedCards.map((c) => getCard(c)?.name).join(", ")}). Every card is open in PvP.{" "}
          <button type="button" className="linkbtn" onClick={onOpenDecks}>
            Choose a deck in Decks
          </button>
        </Notice>
      )}
      {err && (
        <Notice kind="err" testId="net-error">
          {err}{" "}
          {lastAction && (
            <button type="button" className="linkbtn" onClick={() => lastAction()}>
              Retry
            </button>
          )}
        </Notice>
      )}
      <div className="bh-cta">
        <Button variant="primary" cta block busy={busy} disabled={!deckOk} onClick={onBattle} data-testid={mode === "bot" ? "bot" : "battle"}>
          {busy ? "Connecting…" : "Battle"} {!busy && <span className="chev">»</span>}
        </Button>
        <p className="ui-muted bh-note">{mode === "bot" ? "Server-side practice bot that follows the same rules as a player." : "Create a room or join a friend with a 5-letter code."}</p>
      </div>

      <BottomSheet open={modeOpen} title="Choose mode" onClose={() => setModeOpen(false)} testId="mode-sheet">
        <div role="radiogroup" aria-label="Mode" className="opt-list">
          <button type="button" role="radio" aria-checked={mode === "bot"} className="ui-option" onClick={() => decks.setMode("bot" as BattleMode)} data-testid="mode-bot">
            <Icon name="nav/battle" />
            <span className="grow">
              <span className="t">Vs Bot</span>
              <span className="d">Practice against a server-side bot. Not a human opponent.</span>
            </span>
          </button>
          {mode === "bot" && (
            <div className="ui-tabs" role="group" aria-label="Bot level">
              {LEVELS.map((l) => (
                <button key={l} type="button" className="ui-tab" aria-pressed={botChoice === l} onClick={() => pickLevel(l)}>
                  {l === "auto" ? `Auto (${cap(autoBotLevel(profile))})` : cap(l)}
                </button>
              ))}
            </div>
          )}
          <button type="button" role="radio" aria-checked={mode === "private"} className="ui-option" onClick={() => decks.setMode("private")} data-testid="mode-private">
            <Icon name="icons/copy" />
            <span className="grow">
              <span className="t">Private Battle</span>
              <span className="d">Play a friend: create a room or join with a code.</span>
            </span>
          </button>
          <div className="tempo-pick" data-testid="tempo">
            <span className="ui-label">Tempo test</span>
            <div className="ui-tabs" role="group" aria-label="Tempo">
              {(Object.keys(TEMPO_PRESETS) as TempoPreset[]).map((t) => (
                <button key={t} type="button" className="ui-tab" aria-pressed={tempo === t} onClick={() => setTempo(t)} data-testid={`tempo-${t}`}>
                  {TEMPO_PRESETS[t].label}
                </button>
              ))}
            </div>
            <span className="ui-muted">Applies to battles you start (bot or a room you create).</span>
          </div>
          <button type="button" className="ui-option" disabled aria-disabled="true">
            <Icon name="icons/info" />
            <span className="grow">
              <span className="t">Training</span>
              <span className="d">Guided training is not in this build.</span>
            </span>
            <span className="tag">Unavailable</span>
          </button>
          <button type="button" className="ui-option" disabled aria-disabled="true">
            <Icon name="icons/search" />
            <span className="grow">
              <span className="t">Ranked matchmaking</span>
              <span className="d">Public matchmaking does not exist yet.</span>
            </span>
            <span className="tag">Unavailable</span>
          </button>
        </div>
        <Button variant="secondary" block onClick={() => setModeOpen(false)}>
          Done
        </Button>
      </BottomSheet>

      <BottomSheet open={privOpen} title="Private battle" onClose={() => setPrivOpen(false)} testId="private-sheet">
        <Button variant="primary" block busy={busy} disabled={!deckOk || busy} onClick={create} data-testid="create">
          Create room
        </Button>
        <hr className="ui-sep" />
        <label className="ui-label" htmlFor="room-code-input">
          Join with code
        </label>
        <div className="join-row">
          <div className="ui-field">
            <input id="room-code-input" data-testid="code" inputMode="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={8} placeholder="e.g. K7QHM" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === "Enter" && code.trim() && join()} />
          </div>
          <Button variant="secondary" disabled={busy || !code.trim() || !deckOk} onClick={join} data-testid="join">
            Join
          </Button>
        </div>
        {err && <Notice kind="err">{err}</Notice>}
      </BottomSheet>
    </div>
  );
}
