import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as RPointerEvent } from "react";
import { assetReport } from "../game/assets.ts";
import { CARD_BALANCE, MATCH_RULES, getCard, resolvePlacement, type Slot } from "@warline/content";
import { recordResult } from "../profile.ts";
import { cardArt } from "../game/cardArt.ts";
import { GameView } from "../game/GameView.ts";
import type { NetSession } from "../net/session.ts";
import { Hud, formatTicks } from "./Hud.tsx";

const LAYOUT = { top: 0.08, bottom: 0.19 };
const REASONS: Record<string, string> = {
  insufficient_supply: "Not enough Supply",
  not_in_hand: "Card not in hand",
  wrong_half: "Deploy on your own side",
  deploy_zone: "Outside the deployment area",
  structure: "Blocked by a structure",
  river: "Cannot deploy in the river",
  out_of_bounds: "Outside the arena",
  phase: "Match not running",
  invalid_coordinates: "Invalid placement",
  rate_limited: "Too many commands",
  stale: "Command expired (connection lag)",
  malformed: "Invalid command",
  command_limit: "Command limit reached",
};

interface Drag {
  cardId: string;
  pointerId: number;
  sx: number;
  sy: number;
  moved: boolean;
  x: number;
  y: number;
}

export function MatchScreen({ session, onExit, showPerf }: { session: NetSession; onExit: () => void; showPerf: boolean }) {
  useSyncExternalStore(session.subscribe, session.getVersion);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<GameView | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [perfText, setPerfText] = useState("");
  const [, force] = useState(0);
  const slot = (session.hello?.slot ?? 0) as Slot;
  const tickRate = session.hello?.tickRate ?? 20;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const view = new GameView(canvas, { localSlot: slot, layout: LAYOUT });
    viewRef.current = view;
    session.setListener({
      onEntity: (e) => view.upsertEntity({ id: e.id, owner: e.owner, cardId: e.cardId, x: e.x, z: e.z, heading: e.heading, hp: e.hp, maxHp: e.maxHp, state: e.state, tx: e.tx, tz: e.tz, stateEndTick: e.stateEndTick, shotTick: e.shotTick, aimX: e.aimX, aimZ: e.aimZ }),
      onEntityRemoved: (id) => view.removeEntity(id),
      onStructure: (st) => view.setStructureHp(st.id, st.hp, st.maxHp, st.shotTick, st.aimX, st.aimZ),
      onEvents: (events) => {
        for (const ev of events) {
          if (ev.type === "destroyed") view.markDestroyed(ev.entityId, ev.x, ev.z, ev.cardId);
          else if (ev.type === "mine_triggered") view.spawnBoom(ev.x, ev.z, 1.2);
          else if (ev.type === "structure_destroyed" && ev.structureId.includes("op")) {
            // CR-style: a fallen enemy tower opens forward deployment on that lane — say so.
            const enemyTower = !ev.structureId.startsWith(`s${slot}`);
            setToast(enemyTower ? "Tower down! You can now deploy up to it" : "We lost a tower — the enemy can deploy deeper");
            setTimeout(() => setToast(null), 2600);
          }
          else if (ev.type === "sortie_release") {
            // Area strike: a ring of blasts over the marked point.
            view.spawnBoom(ev.x, ev.z, 1.6);
            for (let k = 0; k < 4; k++) view.spawnBoom(ev.x + Math.cos(k * 1.57 + 0.4) * 1.2, ev.z + Math.sin(k * 1.57 + 0.4) * 1.2, 0.9);
          } else if (ev.type === "barrage_impact") {
            for (let k = 0; k < 3; k++) {
              const a = ev.index * 2.1 + k * 2.09;
              const r = 0.5 + ((ev.index + k) % 3) * 0.55;
              view.spawnBoom(ev.x + Math.cos(a) * r, ev.z + Math.sin(a) * r, 0.9);
            }
          } else if (ev.type === "intercepted") {
            view.spawnBoom(ev.x, ev.z, 1.1);
            const mine = ev.owner === slot;
            const msg = ev.beforeRelease && ev.targetCard === "viggen" ? (mine ? "Strike intercepted!" : "Our strike was intercepted") : mine ? "Target intercepted" : "Air unit intercepted";
            setToast(msg);
            setTimeout(() => setToast(null), 1600);
          } else if (ev.type === "sortie_missed" && ev.owner === slot) {
            setToast(ev.reason === "cancelled" ? "Strike shot down" : "Sortie found no target");
            setTimeout(() => setToast(null), 1600);
          }
        }
      },
      onTick: (t) => view.setServerTick(t, tickRate),
      onAck: (a) => {
        view.resolvePending(a.commandId);
        if (a.status === "rejected") {
          setToast(REASONS[a.reason ?? ""] ?? "Rejected");
          setTimeout(() => setToast(null), 1600);
        }
      },
    });
    session.onPendingExpired = (id) => view.resolvePending(id);
    view.start();
    (window as unknown as { __warline: unknown }).__warline = { view, session, stats: () => view.stats.snapshot(), assets: assetReport };
    const timer = setInterval(() => force((n) => n + 1), 250);
    return () => {
      clearInterval(timer);
      session.setListener({});
      session.onPendingExpired = null;
      view.dispose();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    viewRef.current?.setLocalSlot(slot);
  }, [slot]);


  useEffect(() => {
    if (!showPerf) return;
    const t = setInterval(() => {
      const s = viewRef.current?.stats.snapshot();
      if (s) setPerfText(`fps ${s.fps.toFixed(0)}  p50 ${s.p50.toFixed(1)}ms  p95 ${s.p95.toFixed(1)}ms\ncalls ${s.calls}  tris ${(s.triangles / 1000).toFixed(1)}k\nrtt ${session.rttMs?.toFixed(0) ?? "-"}ms`);
    }, 500);
    return () => clearInterval(t);
  }, [showPerf, session]);

  const st = session.state as unknown as {
    matchNumber?: number;
    structures?: Map<string, { hp: number }>;
    phase?: string;
    phaseRemainingTicks?: number;
    players?: Map<string, { name: string; connected: boolean; isBot: boolean; outpostsDestroyed: number; rematch: boolean }>;
    resultId?: string;
    winner?: number;
    resultReason?: string;
  } | null;
  // New match in the same room (rematch): drop stale local selection/pending feedback.
  useEffect(() => {
    setSelected(null);
    for (const id of session.pending.keys()) viewRef.current?.resolvePending(id);
    session.pending.clear();
  }, [st?.matchNumber, session]);
  const priv = session.priv;
  const supply = priv?.supply ?? 0;
  const partial = priv && supply < priv.supplyCap ? Math.min(1, (priv.regenProgress + ((performance.now() - session.privAt) / 1000) * tickRate) / priv.regenInterval) : 0;
  const me = st?.players?.get(String(slot));
  const enemy = st?.players?.get(String(slot === 0 ? 1 : 0));
  const phase = st?.phase ?? "waiting";
  const canPlay = (phase === "regulation" || phase === "overtime") && session.canSend;

  // Lanes where the ENEMY outpost has fallen: forward deployment is legal there (server re-validates).
  const enemySlot = slot === 0 ? 1 : 0;
  const forwardLanes = [0, 1].map((l) => (st?.structures?.get(`s${enemySlot}-op${l}`)?.hp ?? 1) <= 0);

  function zoneMode(cardId: string | null): "own" | "enemy" | "any" | "river" | null {
    const p = cardId ? getCard(cardId)?.placement : null;
    return p === "ownGround" || p === "ownArea" ? "own" : p === "enemyGround" ? "enemy" : p === "anyAir" || p === "anyArea" || p === "anyGround" ? "any" : p === "river" ? "river" : null;
  }
  useEffect(() => {
    const active = drag?.moved ? drag.cardId : selected;
    // Forward lanes apply to mobile ground cards only (mirrors the server rule).
    const fwd = active && getCard(active)?.kind === "ground" ? forwardLanes : [false, false];
    viewRef.current?.showDeployZones(zoneMode(active), fwd);
  });

  function placementAt(cardId: string, clientX: number, clientY: number) {
    const view = viewRef.current;
    const canvas = canvasRef.current;
    if (!view || !canvas) return null;
    const r = canvas.getBoundingClientRect();
    const fy = (clientY - r.top) / r.height;
    if (fy < LAYOUT.top || fy > 1 - LAYOUT.bottom || clientX < r.left || clientX > r.right) return null;
    const w = view.screenToWorld(clientX, clientY);
    if (!w) return null;
    // Same snapping as the server: the preview shows where the card will actually land.
    const res = resolvePlacement(slot, cardId, w.x, w.z, forwardLanes);
    const affordable = (CARD_BALANCE[cardId]?.supply ?? 99) <= supply;
    const pos = res.ok ? { x: res.x, z: res.z } : w;
    return { ...pos, valid: res.ok && affordable && canPlay };
  }

  function commit(cardId: string, clientX: number, clientY: number) {
    const p = placementAt(cardId, clientX, clientY);
    viewRef.current?.setPreview(null);
    if (!p) return false;
    if (!p.valid) {
      const affordable = (CARD_BALANCE[cardId]?.supply ?? 99) <= supply;
      setToast(!canPlay ? REASONS.phase! : !affordable ? REASONS.insufficient_supply! : REASONS.deploy_zone!);
      setTimeout(() => setToast(null), 1400);
      return false;
    }
    const id = session.deploy(cardId, p.x, p.z);
    if (!id) return false;
    viewRef.current?.addPending(id, p.x, p.z);
    return true;
  }

  // Drag state lives in a ref so no pointer event is lost between React commits (fast flicks).
  const dragRef = useRef<Drag | null>(null);
  const handlers = useRef({ placementAt, commit });
  handlers.current = { placementAt, commit };

  function onCardPointerDown(e: RPointerEvent<HTMLDivElement>, cardId: string) {
    e.preventDefault();
    dragRef.current = { cardId, pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, x: e.clientX, y: e.clientY };
    setDrag(dragRef.current);
  }

  useEffect(() => {
    const isMove = (d: Drag, x: number, y: number) => d.moved || Math.hypot(x - d.sx, y - d.sy) > 10;
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      d.moved = isMove(d, e.clientX, e.clientY);
      d.x = e.clientX;
      d.y = e.clientY;
      setDrag({ ...d });
      if (d.moved) {
        const p = handlers.current.placementAt(d.cardId, e.clientX, e.clientY);
        viewRef.current?.setPreview(p ? d.cardId : null, p?.x, p?.z, p?.valid);
      }
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      dragRef.current = null;
      if (isMove(d, e.clientX, e.clientY)) {
        handlers.current.commit(d.cardId, e.clientX, e.clientY);
        setSelected(null);
      } else {
        setSelected((s) => (s === d.cardId ? null : d.cardId));
      }
      viewRef.current?.setPreview(null);
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  // Tap/tap: select a card, then tap the arena.
  function onCanvasPointer(e: RPointerEvent<HTMLCanvasElement>) {
    if (!selected) return;
    if (e.type === "pointerup") {
      if (commit(selected, e.clientX, e.clientY)) setSelected(null);
      return;
    }
    const p = placementAt(selected, e.clientX, e.clientY);
    viewRef.current?.setPreview(p ? selected : null, p?.x, p?.z, p?.valid);
  }

  const result = st?.resultId ? (st.winner === 2 ? "draw" : st.winner === slot ? "win" : "loss") : null;
  // Progress + unlocks (local profile): counted once per result id.
  const [unlocked, setUnlocked] = useState<string[]>([]);
  useEffect(() => {
    if (!result || !st?.resultId) return;
    const newly = recordResult(st.resultId, result, !!enemy?.isBot);
    if (newly.length) setUnlocked(newly);
  }, [result, st?.resultId, enemy?.isBot]);
  const reasonText: Record<string, string> = {
    forfeit: result === "win" ? "Opponent forfeited or disconnected" : "You left or were disconnected too long",
    draw: "Equal outcome",
    tiebreak_damage: "Decided by structure damage",
    sudden_death: "Sudden death: first new structure damage",
    tiebreak_lowest_structure: "Tiebreak: weakest structure lost",
    outposts: "More Outposts destroyed",
    overtime_outpost: "Overtime Outpost destroyed",
    hq_destroyed: "Headquarters destroyed",
  };

  return (
    <div className="match">
      <canvas ref={canvasRef} onPointerDown={onCanvasPointer} onPointerMove={onCanvasPointer} onPointerUp={onCanvasPointer} data-testid="arena" />
      <Hud
        ownName={me?.name ?? "You"}
        enemyName={enemy ? `${enemy.name}${enemy.isBot ? " (BOT)" : ""}` : "—"}
        timer={formatTicks(phase === "countdown" ? MATCH_RULES.regulationTicks : st?.phaseRemainingTicks ?? 0, tickRate)}
        overtime={phase === "overtime"}
        outposts={[me?.outpostsDestroyed ?? 0, enemy?.outpostsDestroyed ?? 0]}
        hand={priv?.hand ?? []}
        next={priv?.next ?? null}
        supply={supply}
        supplyPartial={partial}
        selected={selected}
        onCardPointerDown={onCardPointerDown}
      />
      {session.status === "reconnecting" && <div className="banner warn">Connection lost — reconnecting… (input paused)</div>}
      {session.versionMismatch && <div className="banner warn">{session.versionMismatch}</div>}
      {session.status !== "reconnecting" && enemy && !enemy.connected && !result && <div className="banner warn">Opponent disconnected — seat held</div>}
      {toast && <div className="toast">{toast}</div>}
      {showPerf && <div className="perf">{perfText}</div>}
      {phase === "countdown" && (
        <div className="overlay" style={{ background: "transparent", pointerEvents: "none" }}>
          <div className="big">{Math.max(1, Math.ceil((st?.phaseRemainingTicks ?? 0) / tickRate))}</div>
        </div>
      )}
      {drag?.moved && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>
          <img src={cardArt(drag.cardId)} alt="" />
        </div>
      )}
      {result && (
        <div className="overlay" data-testid="result">
          <div className={`result ${result}`}>{result === "win" ? "VICTORY" : result === "loss" ? "DEFEAT" : "DRAW"}</div>
          <div className="note">{reasonText[st?.resultReason ?? ""] ?? ""}</div>
          <div className="note" style={{ fontSize: 10 }}>Result {st?.resultId}</div>
          {session.rating && (
            <div className="rating" data-testid="rating-change">
              Rating {session.rating.after}{" "}
              <span className={session.rating.delta >= 0 ? "up" : "down"}>
                ({session.rating.delta >= 0 ? "+" : ""}
                {session.rating.delta})
              </span>
            </div>
          )}
          {unlocked.length > 0 && (
            <div className="unlock" data-testid="unlock">
              <span className="lbl">NEW CARD UNLOCKED</span>
              <div className="row">
                {unlocked.map((c) => (
                  <div key={c} className="u">
                    <img src={cardArt(c)} alt="" />
                    <span>{getCard(c)?.name}</span>
                  </div>
                ))}
              </div>
              <span className="note">Read about it in the Collection.</span>
            </div>
          )}
          {me?.rematch ? (
            <button className="btn" disabled data-testid="rematch-wait">
              Waiting for opponent…
            </button>
          ) : (
            <button className="btn primary" data-testid="rematch" disabled={!session.canSend || (!enemy?.isBot && !enemy?.connected)} onClick={() => session.rematch()}>
              {enemy?.rematch ? "Accept rematch" : "Rematch"}
            </button>
          )}
          <button className="btn" onClick={onExit}>
            Return to menu
          </button>
        </div>
      )}
    </div>
  );
}
