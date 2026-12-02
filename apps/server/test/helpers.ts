import { Client, type Room } from "@colyseus/sdk";
import { PROTOCOL_VERSION, ROOM_NAME, type PrivateMsg, type HelloMsg, type AckMsg } from "@warline/protocol";
import { startServer } from "../src/app.ts";
import type { RoomHooks } from "../src/room.ts";

let nextPort = 32000 + Math.floor(Math.random() * 2000);

export async function bootServer(hooks: RoomHooks = {}, latencyMs?: number) {
  const port = nextPort++;
  const server = await startServer({ port, host: "127.0.0.1", hooks, ...(latencyMs ? { latencyMs } : {}) });
  return { server, url: `ws://127.0.0.1:${port}`, port };
}

/** A real network client with a log of every message it received. */
export interface TestPlayer {
  client: Client;
  room: Room;
  hello: HelloMsg | null;
  priv: PrivateMsg | null;
  acks: AckMsg[];
  all: { type: string | number; payload: unknown }[];
}

function attach(client: Client, room: Room): TestPlayer {
  room.reconnection.enabled = false;
  const p: TestPlayer = { client, room, hello: null, priv: null, acks: [], all: [] };
  wire(p);
  return p;
}

export function wire(p: TestPlayer) {
  p.room.onMessage("*", (type: string | number, payload: unknown) => {
    p.all.push({ type, payload });
    if (type === "hello") p.hello = payload as HelloMsg;
    if (type === "private") p.priv = payload as PrivateMsg;
    if (type === "ack") p.acks.push(payload as AckMsg);
  });
}

export async function createPlayer(url: string, mode: "private" | "bot" = "private", extra: Record<string, unknown> = {}) {
  const client = new Client(url);
  const room = await client.create(ROOM_NAME, { protocolVersion: PROTOCOL_VERSION, mode, ...extra });
  return attach(client, room);
}

export async function joinPlayer(url: string, roomId: string, extra: Record<string, unknown> = {}) {
  const client = new Client(url);
  const room = await client.joinById(roomId, { protocolVersion: PROTOCOL_VERSION, mode: "private", ...extra });
  return attach(client, room);
}

export async function waitFor<T>(fn: () => T | undefined | null | false, timeoutMs = 8000, label = "condition"): Promise<T> {
  const t0 = Date.now();
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) throw new Error(`Timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
