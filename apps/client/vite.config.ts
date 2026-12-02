import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative base so the same build works from a sub-path (Capacitor WebView, static hosting).
  base: "./",
  plugins: [react()],
  server: { port: 5173, host: true },
  preview: { port: 4173, host: true },
  build: { target: "es2022", sourcemap: true, chunkSizeWarningLimit: 900 },
});
