/**
 * RENDER BENCH — presentation-only scenes for profiling and V01 visual comparison.
 * Not gameplay: no simulation runs here and nothing is sent to a server. Clearly labelled on screen.
 *   ?bench=v01      static composition approximating the V01 target moment
 *   ?bench=stress   many moving units for frame-time profiling
 */
import { useEffect, useRef, useState } from "react";
import { assetReport } from "../game/assets.ts";
import { GameView, type RenderEntity } from "../game/GameView.ts";
import { Hud } from "./Hud.tsx";

const LAYOUT = { top: 0.08, bottom: 0.19 };

function v01Entities(): RenderEntity[] {
  const e = (id: number, owner: number, cardId: string, x: number, z: number, heading: number, hpFrac = 1, state = "moving", tx = x, tz = z): RenderEntity => ({ id, owner, cardId, x, z, heading, hp: 1000 * hpFrac, maxHp: 1000, state, tx, tz, stateEndTick: 0 });
  return [
    e(1, 0, "strv121", -5.3, -4.2, 0.15, 0.9),
    e(2, 0, "strf9040", -0.8, -5.5, 0.25),
    e(3, 0, "rifle", -2.4, -8.2, 0.3),
    e(4, 0, "gepard", 5.6, -4.6, 0.0),
    e(5, 0, "viggen", 4.4, -9.0, 0.35, 1, "pass", 4.4, 6),
    e(6, 1, "antiarmor", -5.6, 6.2, Math.PI, 0.8),
    e(7, 1, "strv121", 5.2, 5.6, Math.PI + 0.3, 0.7),
    e(8, 1, "hind", 1.5, 8.6, Math.PI + 0.4, 0.85),
  ];
}

export function Bench({ kind: initialKind, switcher = false }: { kind: string; switcher?: boolean }) {
  const [kind, setKind] = useState(initialKind);
  const showPerf = switcher || new URLSearchParams(location.search).has("perf");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [perf, setPerf] = useState("");
  useEffect(() => {
    const view = new GameView(canvasRef.current!, { localSlot: 0, layout: LAYOUT });
    for (const id of ["s0-hq", "s0-op0", "s0-op1", "s1-hq", "s1-op0", "s1-op1"]) view.setStructureHp(id, id === "s1-op1" ? 1700 : 2500, 2500);
    view.setStructureHp("s0-hq", 4000, 4000);
    view.setStructureHp("s1-hq", 4000, 4000);
    let ents: RenderEntity[] = [];
    if (kind === "stress") {
      const cards = ["strv121", "strf9040", "rifle", "antiarmor", "gepard", "jeep", "hind", "bunker"];
      let id = 1;
      for (let i = 0; i < 40; i++) {
        const owner = i % 2;
        const x = (i % 4 < 2 ? -5.5 : 5.5) + ((i * 37) % 7) * 0.4 - 1.2;
        const z = (owner === 0 ? -1 : 1) * (3 + ((i * 13) % 11));
        ents.push({ id: id++, owner, cardId: cards[i % cards.length]!, x, z, heading: owner ? Math.PI : 0, hp: 700, maxHp: 1000, state: "moving", tx: x, tz: z, stateEndTick: 0 });
      }
      ents.push({ id: id++, owner: 0, cardId: "viggen", x: 0, z: -12, heading: 0, hp: 1, maxHp: 1, state: "pass", tx: 0, tz: 6, stateEndTick: 0 });
    } else {
      ents = v01Entities();
    }
    for (const e of ents) view.upsertEntity(e);
    view.start();
    (window as unknown as { __warline: unknown }).__warline = { view, stats: () => view.stats.snapshot(), bench: kind, assets: assetReport };
    let raf = 0;
    const t0 = performance.now();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (kind !== "stress") return;
      const t = (performance.now() - t0) / 1000;
      if (Math.floor(t * 20) === Math.floor((t - 0.016) * 20)) return; // ~20 Hz "snapshots"
      for (const e of ents) {
        if (e.cardId === "bunker") continue;
        const dir = e.owner === 0 ? 1 : -1;
        const z = e.cardId === "viggen" ? -14 + ((t * 9) % 28) : e.tz + dir * ((t * 0.8) % 6);
        view.upsertEntity({ ...e, z, x: e.x + Math.sin(t + e.id) * 0.2 });
      }
    };
    animate();
    const timer = setInterval(() => {
      const s = view.stats.snapshot();
      setPerf(`fps ${s.fps.toFixed(0)}  p50 ${s.p50.toFixed(1)}ms  p95 ${s.p95.toFixed(1)}ms\ncalls ${s.calls}  tris ${(s.triangles / 1000).toFixed(1)}k  units ${ents.length}`);
    }, 500);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
      view.dispose();
    };
  }, [kind]);

  return (
    <div className="match">
      <canvas ref={canvasRef} />
      <Hud ownName="P10_Strängnäs" enemyName="RGT_27" timer="2:14" overtime={false} outposts={[0, 0]} hand={["strv121", "rifle", "gepard", "viggen"]} next="jeep" supply={7} supplyPartial={0.4} selected={null} />
      <div className="labelbox">RENDER BENCH ({kind}) — presentation only, not gameplay</div>
      {showPerf && <div className="perf">{perf}{`\nDPR ${Math.min(window.devicePixelRatio, 1.5).toFixed(2)} (device ${window.devicePixelRatio})  ${window.innerWidth}x${window.innerHeight}`}</div>}
      {switcher && (
        <div style={{ position: "absolute", left: 6, top: "calc(9% + var(--safe-top))", display: "flex", gap: 6 }}>
          {["v01", "stress"].map((k) => (
            <button key={k} className="btn" style={{ minHeight: 34, width: 84, fontSize: 13, background: k === kind ? "#2f74e0" : undefined }} onClick={() => setKind(k)}>
              {k === "v01" ? "V01 (8)" : "Stress (41)"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
