/**
 * TECH-1 network gate: real Colyseus server + real SDK clients over WebSocket.
 * No mocked transport, no local simulation instances.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ARENA, CARD_BALANCE, STARTER_DECKS } from "@warline/content";
import { ROOM_NAME, PROTOCOL_VERSION } from "@warline/protocol";
import { Client } from "@colyseus/sdk";
import { bootServer, createPlayer, joinPlayer, sleep, waitFor, wire, type TestPlayer } from "./helpers.ts";

const cleanups: (() => Promise<unknown>)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()!().catch(() => {});
});

async function pair(hooks = {}, latencyMs?: number) {
  const { server, url } = await bootServer(hooks, latencyMs);
  cleanups.push(() => server.gracefullyShutdown(false));
  const a = await createPlayer(url);
  const b = await joinPlayer(url, a.room.roomId);
  await waitFor(() => a.hello && b.hello && a.priv && b.priv, 5000, "hello+private");
  return { url, a, b, server };
}

async function startMatch(a: TestPlayer, b: TestPlayer) {
  a.room.send("ready");
  b.room.send("ready");
  await waitFor(() => a.room.state.phase === "regulation" && b.room.state.phase === "regulation", 8000, "regulation");
}

/** Pick an affordable ground card from the private hand. */
function groundCard(p: TestPlayer) {
  return p.priv!.hand.find((c) => !["viggen", "draken", "coverfire", "barrage"].includes(c) && CARD_BALANCE[c]!.supply <= p.priv!.supply)!;
}

const ownPoint = (slot: 0 | 1) => (slot === 0 ? { x: -5, z: -6 } : { x: 5, z: 6 });

describe("TECH-1 authoritative room", () => {
  it("two independent clients join one room, get distinct slots and private hands, ready -> start", async () => {
    const { a, b } = await pair();
    expect(a.hello!.slot).toBe(0);
    expect(b.hello!.slot).toBe(1);
    expect(a.hello!.roomId).toBe(b.hello!.roomId);
    expect(a.priv!.hand).toHaveLength(4);
    expect(b.priv!.hand).toHaveLength(4);
    expect(a.priv!.supply).toBe(5);
    expect(a.room.state.players.size).toBe(2);
    await startMatch(a, b);
    const t = a.room.state.tick;
    await sleep(300);
    expect(a.room.state.tick).toBeGreaterThan(t);
  });

  it("one accepted deployment is visible to both clients; private supply/hand update only for owner", async () => {
    const { a, b } = await pair({ seed: 1234 });
    await startMatch(a, b);
    const card = groundCard(a);
    const handBefore = a.priv!.hand.slice();
    const nextBefore = a.priv!.next;
    const bPrivBefore = JSON.stringify(b.priv!.hand);
    a.room.send("deploy", { commandId: "a-1", cardId: card, ...ownPoint(0) });
    const ack = await waitFor(() => a.acks.find((x) => x.commandId === "a-1"), 3000, "ack");
    expect(ack.status).toBe("accepted");
    await waitFor(() => a.room.state.entities.size === 1 && b.room.state.entities.size === 1, 3000, "entity on both");
    const ea = [...a.room.state.entities.values()][0];
    const eb = [...b.room.state.entities.values()][0];
    expect(ea.cardId).toBe(card);
    expect(eb.cardId).toBe(card);
    expect(eb.owner).toBe(0);
    await waitFor(() => a.priv!.hand.includes(nextBefore) && !a.priv!.hand.includes(card), 3000, "hand rotation");
    expect(a.priv!.supply).toBeLessThanOrEqual(5 - CARD_BALANCE[card]!.supply + 1);
    expect(handBefore).not.toEqual(a.priv!.hand);
    expect(JSON.stringify(b.priv!.hand)).toBe(bPrivBefore);
  });

  it("rooms get a short 5-character join code without look-alike characters", async () => {
    const { a, b } = await pair();
    expect(a.room.roomId).toMatch(/^[A-HJKMNP-Z2-9]{5}$/);
    expect(b.room.roomId).toBe(a.room.roomId);
  });

  it("rejects forged/illegal/malformed/duplicate commands with unchanged state", async () => {
    const { a, b } = await pair({ seed: 99 });
    await startMatch(a, b);
    const card = groundCard(a);
    const notInHand = STARTER_DECKS.combinedArms.find((c) => !a.priv!.hand.includes(c))!;
    const supplyBefore = a.priv!.supply;
    const handBefore = a.priv!.hand.join();
    const send = (commandId: string, body: Record<string, unknown>) => a.room.send("deploy", { commandId, ...body });

    send("f1", { cardId: notInHand, x: -5, z: -6 }); // forged card not in hand
    send("f2", { cardId: card, x: -5, z: 6 }); // enemy half
    send("f3", { cardId: card, x: NaN, z: -6 }); // NaN
    send("f4", { cardId: card, x: 1e9, z: -6 }); // out of bounds
    send("f5", { cardId: card, x: 0, z: -40 }); // far outside (structure drops now snap)
    send("f6", { cardId: card, x: -5, z: -6, slot: 1 }); // forged extra field (player id)
    a.room.send("deploy", { commandId: "f7" }); // malformed
    send("f8", { cardId: "x".repeat(5000), x: -5, z: -6 }); // oversized
    send("f9", { cardId: card, x: "5", z: -6 }); // wrong type
    await waitFor(() => a.acks.length >= 9, 4000, "9 acks");
    for (const ack of a.acks) expect(ack.status, JSON.stringify(ack)).toBe("rejected");
    const byId = Object.fromEntries(a.acks.map((x) => [x.commandId, x.reason]));
    expect(byId.f1).toBe("not_in_hand");
    expect(byId.f2).toBe("wrong_half");
    expect(byId.f4).toBe("out_of_bounds");
    expect(byId.f5).toBe("out_of_bounds");
    await sleep(200);
    expect(a.room.state.entities.size).toBe(0);
    expect(b.room.state.entities.size).toBe(0);
    expect(a.priv!.hand.join()).toBe(handBefore);
    expect(a.priv!.supply).toBeGreaterThanOrEqual(supplyBefore);

    // Duplicate command id: exactly one spawn and one charge.
    a.acks.length = 0;
    send("dup", { cardId: card, x: -5, z: -6 });
    send("dup", { cardId: card, x: -5, z: -6 });
    await waitFor(() => a.acks.length >= 2, 3000, "dup acks");
    expect(a.acks.map((x) => x.status).sort()).toEqual(["accepted", "duplicate"]);
    await sleep(200);
    expect(a.room.state.entities.size).toBe(1);
  });

  it("insufficient Supply is rejected without state change", async () => {
    const { a, b } = await pair({ seed: 5 });
    await startMatch(a, b);
    // Spend down: deploy affordable cards until nothing affordable remains.
    let n = 0;
    while (a.priv!.hand.some((c) => CARD_BALANCE[c]!.supply <= a.priv!.supply) && n < 6) {
      const c = a.priv!.hand.find((x) => CARD_BALANCE[x]!.supply <= a.priv!.supply)!;
      const pt = c === "viggen" ? { x: 2, z: 8 } : { x: -5 + n * 0.5, z: -6 };
      a.room.send("deploy", { commandId: `s${n}`, cardId: c, ...pt });
      await waitFor(() => a.acks.find((x) => x.commandId === `s${n}`), 3000, "spend ack");
      n++;
      await sleep(80);
    }
    const tooExpensive = a.priv!.hand.find((c) => CARD_BALANCE[c]!.supply > a.priv!.supply)!;
    const entities = a.room.state.entities.size;
    a.room.send("deploy", { commandId: "poor", cardId: tooExpensive, x: -4, z: -7 });
    const ack = await waitFor(() => a.acks.find((x) => x.commandId === "poor"), 3000, "poor ack");
    expect(ack).toMatchObject({ status: "rejected", reason: "insufficient_supply" });
    await sleep(100);
    expect(a.room.state.entities.size).toBe(entities);
  });

  it("opponent never receives unrevealed cards or private state (incl. after acks/rejections)", async () => {
    const { a, b } = await pair({ seed: 77 });
    await startMatch(a, b);
    // Exercise A's private paths: a rejected and an accepted command.
    a.room.send("deploy", { commandId: "leak-rej", cardId: a.priv!.hand[0], x: -5, z: 6 });
    await waitFor(() => a.acks.find((x) => x.commandId === "leak-rej"), 3000, "rejection");
    await sleep(500);
    // Cards only A owns, minus anything A has actually revealed by deploying.
    const revealed = new Set([...b.room.state.entities.values()].map((e: { cardId: string }) => e.cardId));
    const aOnly = STARTER_DECKS.combinedArms.filter((c) => !(STARTER_DECKS.counterTempo as readonly string[]).includes(c) && !revealed.has(c));
    const dump = JSON.stringify(b.all) + JSON.stringify(b.room.state.toJSON());
    for (const c of aOnly) expect(dump.includes(`"${c}"`), `leaked ${c}`).toBe(false);
    expect(dump.includes("leak-rej"), "A's ack reached B").toBe(false);
    for (const m of b.all.filter((x) => x.type === "private")) expect((m.payload as { slot: number }).slot).toBe(1);
    for (const m of b.all.filter((x) => x.type !== "private")) expect(JSON.stringify(m.payload)).not.toMatch(/"(hand|supply|queue|deck|next|regenProgress)"/);
    expect(JSON.stringify(b.room.state.toJSON())).not.toMatch(/hand|supply|queue|deck/i);
  });

  it("disconnected client restores its slot and private state while the match continues", async () => {
    const { url, a, b } = await pair({ seed: 3, reconnectSeconds: 10 });
    await startMatch(a, b);
    const token = a.room.reconnectionToken;
    const handBefore = a.priv!.hand.join();
    await a.room.leave(false); // unconsented drop
    await waitFor(() => b.room.state.players.get("0")?.connected === false, 4000, "B sees A disconnected");
    const tickAtDrop = b.room.state.tick;
    // B keeps playing while A is away.
    const card = groundCard(b);
    b.room.send("deploy", { commandId: "b-while-away", cardId: card, ...ownPoint(1) });
    await waitFor(() => b.acks.find((x) => x.commandId === "b-while-away"), 3000, "B ack");
    await sleep(400);
    const client = new Client(url);
    const room = await client.reconnect(token);
    room.reconnection.enabled = false;
    const a2: TestPlayer = { client, room, hello: null, priv: null, acks: [], all: [] };
    wire(a2);
    cleanups.push(() => room.leave());
    await waitFor(() => a2.hello && a2.priv, 4000, "rejoin hello/private");
    expect(a2.hello!.slot).toBe(0);
    expect(a2.priv!.hand.join()).toBe(handBefore);
    await waitFor(() => room.state.entities.size === 1, 3000, "fresh baseline with B's unit");
    expect(room.state.tick).toBeGreaterThan(tickAtDrop);
    await waitFor(() => b.room.state.players.get("0")?.connected === true, 3000, "B sees A back");
    // Rejoined client can act.
    const c = groundCard(a2);
    room.send("deploy", { commandId: "a-after", cardId: c, ...ownPoint(0) });
    await waitFor(() => a2.acks.find((x) => x.commandId === "a-after" && x.status === "accepted"), 3000, "post-rejoin ack");
  });

  it("grace expiry forfeits; both clients see the same immutable result", async () => {
    const { a, b } = await pair({ seed: 8, reconnectSeconds: 1 });
    await startMatch(a, b);
    await a.room.leave(false);
    await waitFor(() => b.room.state.resultId !== "", 6000, "result");
    expect(b.room.state.winner).toBe(1);
    expect(b.room.state.resultReason).toBe("forfeit");
  });

  it("complete match to regulation+overtime end: identical result id on both clients", async () => {
    const { a, b } = await pair({ seed: 11, regulationTicks: 40, overtimeTicks: 20 });
    await startMatch(a, b);
    await waitFor(() => a.room.state.resultId !== "" && b.room.state.resultId !== "", 10000, "result on both");
    expect(a.room.state.resultId).toBe(b.room.state.resultId);
    expect(a.room.state.winner).toBe(b.room.state.winner);
    expect(a.room.state.winner).toBe(2); // draw: no combat in TECH-1, equal tiebreak (seat continues until teardown)
    expect(a.room.state.phase).toBe("ended");
    // Commands after the end are rejected.
    a.room.send("deploy", { commandId: "late", cardId: a.priv!.hand[0], x: -5, z: -6 });
    const ack = await waitFor(() => a.acks.find((x) => x.commandId === "late"), 3000, "late ack");
    expect(ack).toMatchObject({ status: "rejected", reason: "phase" });
  });

  it("rejects incompatible protocol version and client-supplied server options", async () => {
    const { server, url } = await bootServer();
    cleanups.push(() => server.gracefullyShutdown(false));
    const c = new Client(url);
    await expect(c.create(ROOM_NAME, { protocolVersion: 999, mode: "private" })).rejects.toThrow(/protocol_mismatch/);
    await expect(c.create(ROOM_NAME, { protocolVersion: PROTOCOL_VERSION, mode: "private", seed: 1 })).rejects.toThrow();
  });

  it("third client cannot join a full private room", async () => {
    const { url, a } = await pair();
    await expect(joinPlayer(url, a.room.roomId)).rejects.toThrow();
  });

  it("server-side bot match obeys the same command path and deploys", async () => {
    const { server, url } = await bootServer({ seed: 21, botReactionTicks: 10 });
    cleanups.push(() => server.gracefullyShutdown(false));
    const a = await createPlayer(url, "bot");
    await waitFor(() => a.hello, 3000, "hello");
    expect(a.room.state.players.get("1")?.isBot).toBe(true);
    a.room.send("ready");
    await waitFor(() => [...a.room.state.entities.values()].some((e) => e.owner === 1), 20000, "bot deploys");
  });

  it("token reuse while connected is a takeover: old socket closed, exactly one controller per seat", async () => {
    const { url, a, b } = await pair({ seed: 4 });
    await startMatch(a, b);
    let oldLeftCode: number | null = null;
    a.room.onLeave((code: number) => (oldLeftCode = code));
    const client = new Client(url);
    const room = await client.reconnect(a.room.reconnectionToken);
    room.reconnection.enabled = false;
    const a2: TestPlayer = { client, room, hello: null, priv: null, acks: [], all: [] };
    wire(a2);
    cleanups.push(() => room.leave());
    await waitFor(() => oldLeftCode !== null, 3000, "old socket closed");
    await waitFor(() => a2.hello && a2.priv, 3000, "new session gets hello/private");
    expect(a2.hello!.slot).toBe(0);
    // The superseded connection can no longer act; the new one can.
    const card = groundCard(a2);
    a.room.send("deploy", { commandId: "old", cardId: card, ...ownPoint(0) });
    room.send("deploy", { commandId: "new", cardId: card, x: -4, z: -7 });
    await waitFor(() => a2.acks.find((x) => x.commandId === "new"), 3000, "new ack");
    await sleep(300);
    expect(a.acks.find((x) => x.commandId === "old")).toBeUndefined();
    expect(b.room.state.entities.size).toBe(1);
  });

  it("leaving the lobby before start frees the seat and reopens the room (no fake result)", async () => {
    const { url, a, b } = await pair({ seed: 31 });
    await b.room.leave(true);
    await waitFor(() => a.room.state.players.size === 1, 3000, "seat freed");
    expect(a.room.state.resultId).toBe("");
    const c = await joinPlayer(url, a.room.roomId);
    await waitFor(() => c.hello, 3000, "new joiner");
    expect(c.hello!.slot).toBe(1);
    await startMatch(a, c);
  });

  it("acks for commands processed while disconnected are replayed on reconnect", async () => {
    const { url, a, b } = await pair({ seed: 33, reconnectSeconds: 10 });
    await startMatch(a, b);
    const card = groundCard(a);
    const token = a.room.reconnectionToken;
    a.room.send("deploy", { commandId: "in-flight", cardId: card, ...ownPoint(0) });
    await a.room.leave(false); // drop immediately after sending
    await sleep(300);
    const client = new Client(url);
    const room = await client.reconnect(token);
    room.reconnection.enabled = false;
    const a2: TestPlayer = { client, room, hello: null, priv: null, acks: [], all: [] };
    wire(a2);
    cleanups.push(() => room.leave());
    const ack = await waitFor(() => a2.acks.find((x) => x.commandId === "in-flight"), 3000, "replayed ack");
    expect(["accepted", "rejected"]).toContain(ack.status);
  });

  it("stale commands (queued through an outage) are rejected", async () => {
    const { a, b } = await pair({ seed: 35 });
    await startMatch(a, b);
    await sleep(2500); // > STALE_COMMAND_TICKS (2 s)
    a.room.send("deploy", { commandId: "stale", cardId: groundCard(a), ...ownPoint(0), seenTick: 1 });
    const ack = await waitFor(() => a.acks.find((x) => x.commandId === "stale"), 3000, "stale ack");
    expect(ack).toMatchObject({ status: "rejected", reason: "stale" });
    a.room.send("deploy", { commandId: "fresh", cardId: groundCard(a), ...ownPoint(0), seenTick: a.room.state.tick });
    expect((await waitFor(() => a.acks.find((x) => x.commandId === "fresh"), 3000, "fresh ack")).status).toBe("accepted");
  });

  it("room is torn down after the result (clients disconnected, room disposed)", async () => {
    const { a, b } = await pair({ seed: 37, regulationTicks: 20, overtimeTicks: 10, resultLingerSeconds: 1 });
    let aLeft = false;
    let bLeft = false;
    a.room.onLeave(() => (aLeft = true));
    b.room.onLeave(() => (bLeft = true));
    await startMatch(a, b);
    await waitFor(() => a.room.state.resultId !== "", 8000, "result");
    await waitFor(() => aLeft && bLeft, 5000, "both disconnected after linger");
    const { matchMaker } = await import("@colyseus/core");
    await waitFor(() => !matchMaker.getLocalRoomById(a.room.roomId), 3000, "room disposed");
  });

  it("rematch: both agree -> fresh match in the same room, new result id, private state reset", async () => {
    const { a, b } = await pair({ seed: 39, regulationTicks: 20, overtimeTicks: 10 });
    await startMatch(a, b);
    await waitFor(() => a.room.state.resultId !== "" && b.room.state.resultId !== "", 8000, "first result");
    const first = a.room.state.resultId;
    a.room.send("rematch");
    await waitFor(() => b.room.state.players.get("0")?.rematch === true, 3000, "B sees A wants rematch");
    expect(a.room.state.phase).toBe("ended");
    b.room.send("rematch");
    await waitFor(() => a.room.state.matchNumber === 2 && b.room.state.matchNumber === 2, 3000, "match 2");
    await waitFor(() => a.room.state.phase === "regulation", 8000, "match 2 regulation");
    expect(a.room.state.resultId).toBe("");
    expect(a.priv!.supply).toBe(5);
    expect(a.room.state.entities.size).toBe(0);
    await waitFor(() => a.room.state.resultId !== "", 8000, "second result");
    expect(a.room.state.resultId).not.toBe(first);
    expect(b.room.state.resultId).toBe(a.room.state.resultId);
  });

  it("rematch request does not survive a drop (no both-waiting deadlock)", async () => {
    const { url, a, b } = await pair({ seed: 41, regulationTicks: 20, overtimeTicks: 10, reconnectSeconds: 10 });
    await startMatch(a, b);
    await waitFor(() => a.room.state.resultId !== "", 8000, "result");
    b.room.send("rematch");
    await waitFor(() => a.room.state.players.get("1")?.rematch === true, 3000, "B requested");
    const token = b.room.reconnectionToken;
    await b.room.leave(false);
    await waitFor(() => a.room.state.players.get("1")?.rematch === false, 3000, "B's request cleared on drop");
    const client = new Client(url);
    const room = await client.reconnect(token);
    room.reconnection.enabled = false;
    cleanups.push(() => room.leave());
    a.room.send("rematch");
    room.send("rematch");
    await waitFor(() => a.room.state.matchNumber === 2, 4000, "rematch after reconnect");
  });

  it("/metrics is off by default and never exposes room codes", async () => {
    const { server, port } = await bootServer();
    cleanups.push(() => server.gracefullyShutdown(false));
    const res = await fetch(`http://127.0.0.1:${port}/metrics`);
    expect(res.status).toBe(404);
  });

  for (const rtt of [100, 200]) it(`works under simulated ${rtt} ms RTT: ack latency recorded`, async () => {
    const { a, b } = await pair({ seed: 42 }, rtt);
    await startMatch(a, b);
    const card = groundCard(a);
    const t0 = Date.now();
    a.room.send("deploy", { commandId: "lat", cardId: card, ...ownPoint(0) });
    await waitFor(() => a.acks.find((x) => x.commandId === "lat"), 5000, "lat ack");
    const ackMs = Date.now() - t0;
    await waitFor(() => b.room.state.entities.size === 1, 5000, "visible on B");
    const visibleMs = Date.now() - t0;
    console.log(`[latency ${rtt}ms RTT] ack=${ackMs}ms visibleOnOpponent=${visibleMs}ms`);
    expect(ackMs).toBeGreaterThanOrEqual(rtt * 0.75);
  });
});
