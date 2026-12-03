export * from "./arena.ts";
export * from "./cards.ts";
export * from "./balance.ts";
export * from "./placement.ts";

import { ARENA_VERSION } from "./arena.ts";
import { BALANCE_VERSION } from "./balance.ts";
/** Frozen per running match. */
export const CONTENT_VERSION = `${ARENA_VERSION}+${BALANCE_VERSION}`;
export * from "./codex.ts";
