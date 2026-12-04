import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ROOM_NAME, PROTOCOL_VERSION } from "@warline/protocol";
import { CONTENT_VERSION } from "@warline/content";
import { SIMULATION_VERSION } from "@warline/simulation";
import { WarlineRoom, type RoomHooks } from "./room.ts";
import { globalRoomMetrics } from "./metrics.ts";
import { activity, aggregate, loadPersistedStats, recentMatches, statsBackend } from "./stats.ts";

export interface StartOptions {
  port: number;
  host?: string;
  /** Server-side room hooks (tests/dev). Never client-controlled. */
  hooks?: RoomHooks;
  latencyMs?: number;
  /** Expose anonymous /metrics (default: WARLINE_METRICS=1). */
  exposeMetrics?: boolean;
}

export async function startServer(opts: StartOptions) {
  const transport = new WebSocketTransport({ maxPayload: 16 * 1024 });
  const app = transport.getExpressApp();
  app.get("/health", (_req, res) => {
    res.json({ ok: true, protocolVersion: PROTOCOL_VERSION, contentVersion: CONTENT_VERSION, simulationVersion: SIMULATION_VERSION });
  });
  // Anonymous balance statistics (no names, ids or room codes). ?content=<version>&mode=bot|pvp
  app.get("/stats", (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    const q = req.query as Record<string, string | undefined>;
    res.json({ backend: statsBackend, liveRooms: globalRoomMetrics.size, perDay: activity(), ...aggregate({ content: q.content ?? CONTENT_VERSION, mode: q.mode }), recent: recentMatches(Number(q.recent ?? 10)) });
  });
  // Room ids are private join codes: metrics are anonymous and only exposed when explicitly enabled.
  if (opts.exposeMetrics ?? process.env.WARLINE_METRICS === "1") {
    app.get("/metrics", (_req, res) => {
      res.json({ rooms: globalRoomMetrics.size, perRoom: [...globalRoomMetrics.values()].map((f) => f()) });
    });
  }
  void loadPersistedStats();
  const server = new Server({ transport, greet: false } as ConstructorParameters<typeof Server>[0]);
  const RoomClass = opts.hooks ? hookedRoom(opts.hooks) : WarlineRoom;
  server.define(ROOM_NAME, RoomClass);
  if (opts.latencyMs) server.simulateLatency(opts.latencyMs);
  await server.listen(opts.port, opts.host);
  return server;
}

function hookedRoom(configured: RoomHooks) {
  return class HookedWarlineRoom extends WarlineRoom {
    protected override hooks: RoomHooks = configured;
  };
}
