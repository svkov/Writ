type Loss = 'ally' | 'enemy';

function rise(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export class YanReaction {
  private loss?: Loss;
  private elapsed = 0;

  reset() {
    this.loss = undefined;
    this.elapsed = 0;
  }

  witness(loss: Loss) {
    // An ally falling in the same volley always interrupts a celebration.
    if (this.loss === 'ally' && loss === 'enemy' && this.elapsed < 0.85) return;
    if (this.loss !== loss || this.elapsed > 0.45) this.elapsed = 0;
    this.loss = loss;
  }

  step(seconds: number, reduced: boolean) {
    const t = (this.elapsed += seconds);
    const reach = reduced ? 0.55 : 1;
    const mourn = this.loss === 'ally' ? rise(t / 0.23) * rise((1.52 - t) / 0.54) * reach : 0;
    const cheer = this.loss === 'enemy' ? rise(t / 0.16) * rise((0.93 - t) / 0.34) * reach : 0;
    const hop = cheer && !reduced ? Math.max(0, 1 - ((t - 0.25) / 0.19) ** 2) : 0;
    return { cheer, mourn, hop };
  }
}
