import { serverUrl } from "../config.ts";

/** Anonymous random id per device, so telemetry can count unique players. No account behind it. */
export function playerId(): string {
  const KEY = "warline.playerId";
  try {
    let id = localStorage.getItem(KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,40}$/.test(id)) {
      id = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "anon-nostorage";
  }
}

/** HTTP(S) origin of the game server (same host as the WebSocket). */
export function serverHttp(): string {
  return serverUrl().replace(/^ws/, "http");
}
