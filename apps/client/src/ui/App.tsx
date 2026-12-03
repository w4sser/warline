import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { NetSession } from "../net/session.ts";
import { MatchScreen } from "./MatchScreen.tsx";
import { Collection } from "./Collection.tsx";
import { useProfile, setUnlockAll } from "../profile.ts";
import { useDecks } from "../decks/useDecks.ts";
import { AppShell, Unavailable, type Tab } from "./screens/AppShell.tsx";
import { BattleHome } from "./screens/BattleHome.tsx";
import { DecksScreen } from "./screens/DecksScreen.tsx";
import { BottomSheet, Button, Icon, LoadingState, Notice } from "./kit/components.tsx";

export function App() {
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const [session, setSession] = useState(() => new NetSession());
  useSyncExternalStore(session.subscribe, session.getVersion);
  const decks = useDecks();
  const profile = useProfile();
  const [name, setName] = useState(() => localStorage.getItem("warline.name") ?? "");
  const [resumeTried, setResumeTried] = useState(false);
  const [tab, setTab] = useState<Tab>(params.get("join") ? "battle" : "battle");
  const [settings, setSettings] = useState(false);
  const showPerf = params.has("perf");

  const resumeOnce = useRef(false);
  useEffect(() => {
    if (resumeOnce.current) return; // StrictMode double-invokes effects in dev
    resumeOnce.current = true;
    void session.tryResume().finally(() => setResumeTried(true));
  }, [session]);

  useEffect(() => {
    try {
      if (name) localStorage.setItem("warline.name", name);
    } catch {
      /* preference only */
    }
  }, [name]);

  const st = session.state as unknown as { phase?: string; mode?: string; players?: Map<string, { name: string; connected: boolean; ready: boolean; isBot: boolean }> } | null;
  const inRoom = !!session.room && (session.status === "connected" || session.status === "reconnecting");

  const reset = async () => {
    await session.leave().catch(() => {});
    setSession(new NetSession());
  };

  if (!resumeTried) return <LoadingState label="Checking for a match in progress…" />;

  if (inRoom && st && st.phase && st.phase !== "waiting") {
    return <MatchScreen session={session} onExit={reset} showPerf={showPerf} />;
  }

  if (inRoom && st) return <Lobby session={session} st={st} onLeave={reset} />;

  return (
    <AppShell tab={tab} onTab={setTab} name={name} onSettings={() => setSettings(true)} badges={{ collection: profile.fresh.length }}>
      {tab === "battle" && <BattleHome session={session} decks={decks} name={name} onOpenDecks={() => setTab("decks")} />}
      {tab === "decks" && <DecksScreen decks={decks} />}
      {tab === "collection" && <Collection embedded />}
      {tab === "shop" && <Unavailable icon="nav/shop" title="Shop" text="There is nothing to buy. All gameplay cards are earned by playing." />}
      {tab === "operations" && <Unavailable icon="nav/operations" title="Operations" text="Missions and events will live here once they exist." />}
      <BottomSheet open={settings} title="Settings" onClose={() => setSettings(false)} testId="settings-sheet">
        <label className="ui-label" htmlFor="cmd-name">
          Commander name
        </label>
        <div className="ui-field">
          <input id="cmd-name" placeholder="Commander" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} data-testid="name" />
        </div>
        <label className="ui-check-row">
          <input type="checkbox" checked={!!profile.unlockAll} onChange={(e) => setUnlockAll(e.target.checked)} />
          <span>Playtest: unlock all cards</span>
        </label>
        <p className="ui-muted">Prototype build: authoritative server, no accounts, progress is stored on this device only. Motion follows your system's reduce-motion setting.</p>
        <Button variant="secondary" block onClick={() => setSettings(false)}>
          Done
        </Button>
      </BottomSheet>
    </AppShell>
  );
}

type LobbyState = { mode?: string; players?: Map<string, { name: string; connected: boolean; ready: boolean; isBot: boolean }> };

/** B05: real waiting room (room code, players, ready, leave, reconnect state). */
function Lobby({ session, st, onLeave }: { session: NetSession; st: LobbyState; onLeave: () => void }) {
  const [copied, setCopied] = useState(false);
  const players = [...(st.players?.values() ?? [])];
  const me = session.hello ? st.players?.get(String(session.hello.slot)) : undefined;
  const code = session.room!.roomId;
  const link = `${location.origin}${location.pathname}?join=${code}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="ui-root lobby" data-testid="lobby">
      <div className="ui-page lobby-page">
        <p className="ui-sub">{st.mode === "bot" ? "Practice" : "Private battle"}</p>
        <h1 className="ui-h">{st.mode === "bot" ? "Training match" : "Waiting room"}</h1>
        {st.mode === "bot" ? (
          <p className="ui-muted">Your opponent is a server-side bot that follows the same rules as a player.</p>
        ) : (
          <div className="ui-panel lobby-code">
            <span className="ui-label">Room code</span>
            <div className="code-big" data-testid="room-code">
              {code}
            </div>
            <Button variant="quiet" onClick={copy}>
              <Icon name={copied ? "icons/check" : "icons/copy"} />
              {copied ? "Link copied" : "Copy invite link"}
            </Button>
          </div>
        )}
        <div className="lobby-players" role="list" aria-label="Players">
          {[0, 1].map((s) => {
            const p = st.players?.get(String(s));
            return (
              <div className="ui-row" role="listitem" key={s}>
                <Icon name={s === session.hello?.slot ? "hud/friendly" : "hud/enemy"} className={s === session.hello?.slot ? "team-f" : "team-e"} />
                <span className="grow">
                  <span className="v">{p ? p.name : "Waiting for opponent…"}</span>
                  <span className="k">{p ? (p.connected ? "Connected" : "Disconnected") : "Not joined"}</span>
                </span>
                {p?.isBot && <span className="tagx">BOT</span>}
                {p && <span className={`tagx${p.ready ? " ok" : ""}`}>{p.ready ? "Ready" : "Not ready"}</span>}
              </div>
            );
          })}
        </div>
        {session.status === "reconnecting" && <Notice kind="err">Connection lost — reconnecting…</Notice>}
        <div className="lobby-actions">
          <Button variant="primary" cta block data-testid="ready" disabled={!me || me.ready || players.length < 2} onClick={() => session.ready()}>
            {me?.ready ? "Waiting…" : players.length < 2 ? "Waiting for opponent" : "Ready"}
          </Button>
          <Button variant="quiet" block onClick={onLeave} data-testid="leave">
            Leave
          </Button>
        </div>
      </div>
    </div>
  );
}
