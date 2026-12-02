/** Frame-time statistics for profiling overlays and automated baselines. */
export class FrameStats {
  private last = 0;
  private times: number[] = [];
  calls = 0;
  triangles = 0;
  frames = 0;
  record(t: number, calls: number, triangles: number) {
    if (this.last) {
      this.times.push(t - this.last);
      if (this.times.length > 600) this.times.shift();
    }
    this.last = t;
    this.calls = calls;
    this.triangles = triangles;
    this.frames++;
  }
  snapshot() {
    const s = this.times.slice().sort((a, b) => a - b);
    const q = (p: number) => (s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))]! : 0);
    const mean = s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0;
    return { frames: this.frames, fps: mean ? 1000 / mean : 0, p50: q(0.5), p95: q(0.95), max: s[s.length - 1] ?? 0, calls: this.calls, triangles: this.triangles };
  }
  reset() {
    this.times = [];
  }
}
