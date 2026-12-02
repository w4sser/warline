import { startServer } from "./app.ts";

const port = Number(process.env.PORT ?? 2567);
const host = process.env.HOST ?? "0.0.0.0";
const latencyMs = process.env.WARLINE_LATENCY_MS ? Number(process.env.WARLINE_LATENCY_MS) : undefined;
await startServer({ port, host, latencyMs });
console.log(`[warline] authoritative server listening on ws://${host}:${port}`);
