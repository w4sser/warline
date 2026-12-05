/**
 * Scoreboard: Elo ladder from the game server (/leaderboard). Only PvP counts; one rating per device.
 * Real server data only: loading, error and empty states say so instead of inventing rows.
 */
import { useCallback, useEffect, useState } from "react";
import { playerId, serverHttp } from "../../net/identity.ts";
import { Button, EmptyState, LoadingState, Notice } from "../kit/components.tsx";

interface Entry {
  rank: number;
  isMe: boolean;
  name: string;
  rating: number;
  games: number;
  wins: number;
  losses: number;
}
interface Board {
  top: Entry[];
  me: (Entry & { draws: number }) | null;
}

export function RankingScreen() {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`${serverHttp()}/leaderboard?limit=50&me=${encodeURIComponent(playerId())}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setBoard((await r.json()) as Board);
    } catch {
      setError("Could not load the scoreboard. The server may be waking up — try again in a moment.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <div className="ui-page rank" data-testid="ranking">
      <div>
        <h1 className="ui-h">Scoreboard</h1>
        <p className="ui-sub">Elo · PvP and bots</p>
      </div>
      {loading && !board && <LoadingState label="Loading scoreboard…" />}
      {error && (
        <>
          <Notice kind="err">{error}</Notice>
          <Button variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </>
      )}
      {board && (
        <>
          <div className="ui-panel rank-me" data-testid="rank-me">
            {board.me ? (
              <>
                <span className="ui-label">Your rating</span>
                <div className="rank-me-row">
                  <span className="rank-big">{board.me.rating}</span>
                  <span className="rank-pos">#{board.me.rank}</span>
                </div>
                <span className="ui-muted">
                  {board.me.wins} W · {board.me.losses} L{board.me.draws ? ` · ${board.me.draws} D` : ""} · {board.me.games} games
                </span>
              </>
            ) : (
              <>
                <span className="ui-label">Unranked</span>
                <span className="ui-muted">Finish any battle to get on the board. Everyone starts at 1000.</span>
              </>
            )}
          </div>
          {board.top.length === 0 ? (
            <EmptyState icon="nav/ranking" title="No ranked battles yet">
              The first finished battle puts you on the board.
            </EmptyState>
          ) : (
            <ol className="rank-list" data-testid="rank-list">
              {board.top.map((e) => (
                <li key={e.rank} className={`ui-row rank-row${e.isMe ? " me" : ""}${e.rank <= 3 ? ` top${e.rank}` : ""}`}>
                  <span className="rank-n">{e.rank}</span>
                  <span className="rank-name">{e.name}</span>
                  <span className="rank-wl">
                    {e.wins}–{e.losses}
                  </span>
                  <span className="rank-r">{e.rating}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="ui-muted">Your rating is stored for this device. PvP counts fully; bots are fixed opponents (Easy 700, Normal 900, Hard 1100) and move your rating half as much.</p>
        </>
      )}
    </div>
  );
}
