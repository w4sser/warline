/** Environment-based server URL so real phones on the LAN reach the dev host, not their own localhost. */
export function serverUrl(): string {
  const env = import.meta.env.VITE_SERVER_URL as string | undefined;
  const q = new URLSearchParams(location.search).get("server");
  if (q) return q;
  if (env) return env;
  const proto = location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${location.hostname}:2567`;
}
