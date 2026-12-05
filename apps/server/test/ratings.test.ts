import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { __resetRatings, applyBotResult, applyResult, elo, leaderboard, ratingOf } from "../src/ratings.ts";
import { bootServer, createPlayer, joinPlayer, waitFor } from "./helpers.ts";

beforeEach(() => __resetRatings());
const cleanups: (() => Promise<unknown>)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()!().catch(() => {});
});

describe("Elo", () => {
  it("equal ratings: winner gains K/2, loser loses K/2; draw changes nothing", () => {
    expect(elo(1000, 1000, 1, 40, 40)).toEqual([1020, 980]);
    expect(elo(1000, 1000, 0.5, 40, 40)).toEqual([1000, 1000]);
  });
  it("beating a much stronger player pays more than beating a weaker one", () => {
    const [up] = elo(1000, 1400, 1, 24, 24);
    const [small] = elo(1400, 1000, 1, 24, 24);
    expect(up - 1000).toBeGreaterThan(small - 1400);
  });
  it("applyResult updates both players, counts W/L, ranks the leaderboard and never exposes ids", async () => {
    await applyResult({ id: "dev-aaaaaaaa", name: "Robert" }, { id: "dev-bbbbbbbb", name: "Ossie" }, 0);
    const [r] = (await applyResult({ id: "dev-aaaaaaaa", name: "Robert" }, { id: "dev-cccccccc", name: "Lord" }, 0))!;
    expect(r.before).toBe(1020);
    expect(r.after).toBeGreaterThan(1020);
    const top = await leaderboard(10, "dev-aaaaaaaa");
    expect(top[0]).toMatchObject({ rank: 1, name: "Robert", games: 2, wins: 2, losses: 0, isMe: true });
    expect(top.find((x) => x.name === "Ossie")).toMatchObject({ losses: 1, isMe: false });
    expect(JSON.stringify(top)).not.toMatch(/dev-/);
    expect(await ratingOf("dev-bbbbbbbb")).toMatchObject({ rank: 3, rating: 980 }) // Lord lost to a 1020 player: ~982;
    expect(await ratingOf("dev-unknown1")).toBeNull();
  });
  it("same device on both seats is not rated", async () => {
    expect(await applyResult({ id: "dev-aaaaaaaa", name: "A" }, { id: "dev-aaaaaaaa", name: "A" }, 0)).toBeNull();
  });
});

describe("bot battles", () => {
  it("beating a bot moves half as much as PvP and the bot level sets the stake", async () => {
    const win = await applyBotResult({ id: "dev-botfan01", name: "R" }, "normal", true);
    expect(win.before).toBe(1000);
    expect(win.delta).toBe(Math.round(40 * 0.5 * (1 - 1 / (1 + 10 ** ((900 - 1000) / 400)))));
    __resetRatings();
    const easy = await applyBotResult({ id: "dev-botfan01", name: "R" }, "easy", true);
    __resetRatings();
    const hard = await applyBotResult({ id: "dev-botfan01", name: "R" }, "hard", true);
    expect(hard.delta).toBeGreaterThan(easy.delta);
    __resetRatings();
    const loss = await applyBotResult({ id: "dev-botfan01", name: "R" }, "easy", false);
    expect(loss.delta).toBeLessThan(-10);
  });
});

describe("rated PvP over the network", () => {
  it("a forfeit win sends each player their Elo change", async () => {
    const { server, url } = await bootServer({ seed: 8, reconnectSeconds: 1 });
    cleanups.push(() => server.gracefullyShutdown(false));
    const a = await createPlayer(url, "private", { playerId: "dev-player-a1", name: "A" });
    const b = await joinPlayer(url, a.room.roomId, { playerId: "dev-player-b2", name: "B" });
    await waitFor(() => a.hello && b.hello, 5000, "hello");
    a.room.send("ready");
    b.room.send("ready");
    await waitFor(() => b.room.state.phase === "regulation", 8000, "regulation");
    await a.room.leave(false);
    const msg = await waitFor(() => b.all.find((m) => m.type === "rating")?.payload as { before: number; after: number; delta: number } | undefined, 8000, "rating msg");
    expect(msg).toEqual({ before: 1000, after: 1020, delta: 20 });
    expect(await ratingOf("dev-player-a1")).toMatchObject({ rating: 980, losses: 1 });
  });
});
