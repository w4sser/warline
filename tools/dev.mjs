// One-command local dev: authoritative server + Vite client. Ctrl+C stops both.
import { spawn } from "node:child_process";

const procs = [
  spawn("npm", ["run", "dev", "-w", "@warline/server"], { stdio: "inherit", shell: process.platform === "win32" }),
  spawn("npm", ["run", "dev", "-w", "@warline/client"], { stdio: "inherit", shell: process.platform === "win32" }),
];
console.log("[warline] server ws://<host>:2567  client http://<host>:5173  (use your LAN IP on phones)");
const stop = () => {
  for (const p of procs) p.kill("SIGTERM");
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const p of procs) p.on("exit", (code) => code && code !== 0 && stop());
