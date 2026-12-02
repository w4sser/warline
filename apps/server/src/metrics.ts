/** Server tick timing metrics (p50/p95, overruns, dropped backlog). */
export class TickMetrics {
  private samples: number[] = [];
  overruns = 0;
  droppedTicks = 0;
  ticks = 0;
  constructor(private readonly budgetMs: number, private readonly cap = 2000) {}
  record(ms: number) {
    this.ticks++;
    if (ms > this.budgetMs) this.overruns++;
    this.samples.push(ms);
    if (this.samples.length > this.cap) this.samples.shift();
  }
  snapshot() {
    const s = this.samples.slice().sort((a, b) => a - b);
    const q = (p: number) => (s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))]! : 0);
    return { ticks: this.ticks, p50: q(0.5), p95: q(0.95), max: s[s.length - 1] ?? 0, overruns: this.overruns, droppedTicks: this.droppedTicks };
  }
}

export const globalRoomMetrics = new Map<string, () => ReturnType<TickMetrics["snapshot"]>>();
