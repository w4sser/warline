import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { NetSession } from "../net/session.ts";
import { MatchScreen } from "./MatchScreen.tsx";
import { DeckPicker, useDeck } from "./DeckPicker.tsx";
import { Collection } from "./Collection.tsx";
import { autoBotLevel, nextUnlock, useProfile, type BotLevel } from "../profile.ts";


export function App() {
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const [session, setSession] = useState(() => new NetSession());
  useSyncExternalStore(session.subscribe, session.getVersion);
  const deckState = useDeck();
  const deck = deckState.deck;
  const [code, setCode] = useState(params.get("join") ?? "");
  const [name, setName] = useState(() => localStorage.getItem("warline.name") ?? "");
  const [resumeTried, setResumeTried] = useState(false);
  const showPerf = params.has("perf");
  const profile = useProfile();
  const [screen, setScreen] = useState<"menu" | "collection">("menu");
  const [botChoice, setBotChoice] = useState<"auto" | BotLevel>("auto");
  const botLevel: BotLevel = botChoice === "auto" ? autoBotLevel(profile) : botChoice;

  const resumeOnce = useRef(false);
  useEffect(() => {
    if (resumeOnce.current) return; // StrictMode double-invokes effects in dev
    resumeOnce.current = true;
    void session.tryResume().finally(() => setResumeTried(true));
  }, [session]);

  useEffect(() => {
    if (name) localStorage.setItem("warline.name", name);
  }, [name]);

  const st = session.state as unknown as { phase?: string; mode?: string; players?: Map<string, { name: string; connected: boolean; ready: boolean; isBot: boolean }> } | null;
  const inRoom = !!session.room && (session.status === "connected" || session.status === "reconnecting");

  const reset = async () => {
    await session.leave().catch(() => {});
    setSession(new NetSession());
  };

  if (screen === "collection" && !inRoom) return <Collection onClose={() => setScreen("menu")} />;

  if (!resumeTried) return <div className="screen"><p className="note">Loading…</p></div>;

  if (inRoom && st && st.phase && st.phase !== "waiting") {
    return <MatchScreen session={session} onExit={reset} showPerf={showPerf} />;
  }

  if (inRoom && st) {
    const players = [...(st.players?.values() ?? [])];
    const me = session.hello ? st.players?.get(String(session.hello.slot)) : undefined;
    const link = `${location.origin}${location.pathname}?join=${session.room!.roomId}`;
    return (
      <div className="screen" data-testid="lobby">
        <h2 className="title" style={{ fontSize: 26 }}>{st.mode === "bot" ? "TRAINING MATCH" : "PRIVATE MATCH"}</h2>
        {st.mode === "bot" ? (
          <p className="note">Opponent is a server-side bot that follows the same rules as a player.</p>
        ) : (
          <>
            <p className="note">Share this room code with your opponent:</p>
            <div className="code" data-testid="room-code">{session.room!.roomId}</div>
            <button className="btn" onClick={() => navigator.clipboard?.writeText(link)}>Copy invite link</button>
          </>
        )}
        <div className="players">
          {[0, 1].map((s) => {
            const p = st.players?.get(String(s));
            return (
              <div className="player" key={s}>
                <i className={`dot${p?.connected ? " on" : ""}`} />
                <span>{p ? p.name : "Waiting for opponent…"}</span>
                {p?.isBot && <span className="tag bot">BOT</span>}
                {p && <span className={`tag${p.ready ? " ready" : ""}`}>{p.ready ? "READY" : "NOT READY"}</span>}
              </div>
            );
          })}
        </div>
        <button className="btn primary" data-testid="ready" disabled={!me || me.ready || players.length < 2} onClick={() => session.ready()}>
          {me?.ready ? "Waiting for opponent…" : "Ready"}
        </button>
        <button className="btn" onClick={reset}>Leave</button>
        {session.status === "reconnecting" && <p className="err">Reconnecting…</p>}
      </div>
    );
  }

  const busy = session.status === "connecting";
  return (
    <div className="screen" data-testid="menu">
      <h1 className="title">WARLINE</h1>
      <p className="subtitle">Combined-arms arena · prototype</p>
      <input className="input" style={{ maxWidth: 320, width: "100%", flex: "none" }} placeholder="Commander name" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} />
      <DeckPicker d={deckState} />
      <button className="btn primary" data-testid="create" disabled={busy || !deckState.valid} onClick={() => session.createRoom("private", [...deck], name || undefined).catch(() => {})}>
        Create private match
      </button>
      <div className="row">
        <input className="input" data-testid="code" placeholder="Room code" maxLength={8} style={{ textTransform: "uppercase", letterSpacing: 2 }} value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn" style={{ width: 96 }} data-testid="join" disabled={busy || !code.trim() || !deckState.valid} onClick={() => session.joinRoom(code, [...deck], name || undefined).catch(() => {})}>
          Join
        </button>
      </div>
      <button className="btn bot" data-testid="bot" disabled={busy || !deckState.valid} onClick={() => session.createRoom("bot", [...deck], name || undefined, botLevel).catch(() => {})}>
        Training vs bot · {botLevel[0]!.toUpperCase() + botLevel.slice(1)}
      </button>
      <div className="seg small" aria-label="Bot level">
        {(["auto", "easy", "normal", "hard"] as const).map((l) => (
          <button key={l} className={botChoice === l ? "on" : ""} onClick={() => setBotChoice(l)}>
            {l === "auto" ? "Auto" : l[0]!.toUpperCase() + l.slice(1)}
          </button>
        ))}
      </div>
      <button className="btn coll-btn" data-testid="open-collection" onClick={() => setScreen("collection")}>
        Collection
        {profile.fresh.length > 0 && <span className="badge">{profile.fresh.length} NEW</span>}
        {nextUnlock(profile) && profile.fresh.length === 0 && <span className="sub">next card at {nextUnlock(profile)!.at} pts</span>}
      </button>
      {session.error && <p className="err">{session.error}</p>}
      <p className="note">TECH-1 prototype: authoritative server, temporary greybox art. No accounts, no public matchmaking.</p>
    </div>
  );
}
