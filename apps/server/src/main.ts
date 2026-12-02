import { startServer } from "./app.ts";

const port = Number(process.env.PORT ?? 2567);
const host = process.env.HOST ?? "0.0.0.0";
const latencyMs = process.env.WARLINE_LATENCY_MS ? Number(process.env.WARLINE_LATENCY_MS) : undefined;
// Test-only server-side hooks (e.g. short matches for browser E2E). Never set in production.
const hooks = process.env.WARLINE_TEST_HOOKS ? JSON.parse(process.env.WARLINE_TEST_HOOKS) : undefined;
if (hooks) console.warn("[warline] TEST HOOKS ACTIVE:", hooks);
await startServer({ port, host, latencyMs, ...(hooks ? { hooks } : {}) });
console.log(`[warline] authoritative server listening on ws://${host}:${port}`);
