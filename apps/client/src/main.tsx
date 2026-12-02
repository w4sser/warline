import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App.tsx";
import { Bench } from "./ui/Bench.tsx";
import { renderPortraits } from "./game/portraits.ts";
import "./ui/styles.css";

function webgl2Available(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

const root = createRoot(document.getElementById("root")!);
const params = new URLSearchParams(location.search);

if (!webgl2Available()) {
  root.render(
    <div className="frame">
      <div className="screen fallback">
        <h1 className="title">WARLINE</h1>
        <p className="err">This device or browser does not support WebGL 2, which WARLINE requires.</p>
        <p className="note">Try an up-to-date Chrome, Safari or Firefox, or enable hardware acceleration.</p>
      </div>
    </div>,
  );
} else {
  renderPortraits();
  const bench = params.get("bench");
  root.render(
    <StrictMode>
      <div className="frame">{bench ? <Bench kind={bench} /> : <App />}</div>
    </StrictMode>,
  );
}
