/**
 * Server-side bot commander. Observes only legal information (its own private view and the
 * public view) and submits the same commands a human would, through the same queue.
 * TECH-1/2 baseline: simple timing + lane balancing. Difficulty = decision quality/delay only.
 */
import { ARENA, CARD_BALANCE, checkPlacement, getCard, forwardSign, type Slot } from "@warline/content";
import type { PrivateView, PublicView } from "@warline/simulation";
import type { DeployCardMsg } from "@warline/protocol";

export class BotCommander {
  private nextDecisionTick = 0;
  private seq = 0;
  private rng: { s: number };

  constructor(
    readonly slot: Slot,
    seed: number,
    private readonly reactionTicks = 30,
  ) {
    this.rng = { s: seed ^ 0x5bd1e995 };
  }

  private rand(): number {
    this.rng.s = (this.rng.s + 0x6d2b79f5) | 0;
    let t = this.rng.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  decide(pub: PublicView, priv: PrivateView): DeployCardMsg | null {
    if (pub.phase !== "regulation" && pub.phase !== "overtime") return null;
    if (pub.tick < this.nextDecisionTick) return null;
    this.nextDecisionTick = pub.tick + this.reactionTicks + Math.floor(this.rand() * 20);
    const affordable = priv.hand.filter((c) => CARD_BALANCE[c]!.supply <= priv.supply);
    // Bank Supply unless near cap, to create occasional larger pushes.
    if (affordable.length === 0 || (priv.supply < 7 && this.rand() < 0.5)) return null;
    const cardId = affordable[Math.floor(this.rand() * affordable.length)]!;
    const card = getCard(cardId)!;
    const f = forwardSign(this.slot);
    // Lane balancing: pick the lane where enemy presence on our half is highest, else the weaker own lane.
    const lanePressure = [0, 1].map((lane) =>
      pub.entities.filter((e) => e.owner !== this.slot && (lane === 0 ? e.x < 0 : e.x >= 0) && e.z * f < 0).length -
      0.5 * pub.entities.filter((e) => e.owner === this.slot && (lane === 0 ? e.x < 0 : e.x >= 0)).length,
    );
    const lane = lanePressure[0]! === lanePressure[1]! ? (this.rand() < 0.5 ? 0 : 1) : lanePressure[0]! > lanePressure[1]! ? 0 : 1;
    const laneX = ARENA.laneX[lane];
    for (let attempt = 0; attempt < 8; attempt++) {
      let x = laneX + (this.rand() - 0.5) * 3;
      let z: number;
      if (card.placement === "enemyGround") z = f * (4 + this.rand() * 8);
      else if (card.placement === "anyAir") z = -f * (3 + this.rand() * 6);
      else z = -f * (3 + this.rand() * 6);
      x = Math.max(-8, Math.min(8, x));
      if (checkPlacement(this.slot, cardId, x, z).ok) {
        return { commandId: `bot-${this.slot}-${++this.seq}`, cardId, x, z };
      }
    }
    return null;
  }
}
