import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { CONTENT_VERSION } from "../../packages/content/src/index.ts";

/** Publishes the build's content version so a stale tab can tell when the new client is live. */
const versionFile = () => ({
  name: "warline-version-file",
  generateBundle(this: { emitFile(f: { type: "asset"; fileName: string; source: string }): void }) {
    this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ content: CONTENT_VERSION }) });
  },
});

export default defineConfig({
  // Relative base so the same build works from a sub-path (Capacitor WebView, static hosting).
  base: "./",
  plugins: [react(), versionFile()],
  server: { port: 5173, host: true },
  preview: { port: 4173, host: true },
  build: { target: "es2022", sourcemap: true, chunkSizeWarningLimit: 900 },
});
