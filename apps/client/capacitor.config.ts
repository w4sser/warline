import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor shell (selected mobile packaging path). Native readiness is NOT claimed:
 * see docs/ENGINE.md "Mobile feasibility" for device coverage and blockers.
 * The packaged client reads VITE_SERVER_URL at build time to reach a LAN/test server.
 */
const config: CapacitorConfig = {
  appId: "se.wildlabs.warline",
  appName: "WARLINE",
  webDir: "dist",
  android: { allowMixedContent: true },
  server: { cleartext: true, androidScheme: "https" },
};

export default config;
