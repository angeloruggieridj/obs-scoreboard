// SPDX-License-Identifier: GPL-2.0-or-later
// Elgato allows at most 10 repaints per second per key. Per key: the first
// paint runs at once; later ones inside the interval are coalesced and the
// last submitted one runs when the interval ends.

type Paint = () => Promise<void> | void;
type Schedule = (fn: () => void, ms: number) => unknown;

interface KeyState {
  lastPaint: number;
  pending: Paint | null;
  timerSet: boolean;
}

export class RepaintLimiter {
  private readonly keys = new Map<string, KeyState>();

  constructor(
    private readonly minIntervalMs = 100,
    private readonly now: () => number = () => Date.now(),
    private readonly schedule: Schedule = (fn, ms) => setTimeout(fn, ms),
  ) {}

  submit(keyId: string, paint: Paint): void {
    let st = this.keys.get(keyId);
    if (!st) {
      st = { lastPaint: -Infinity, pending: null, timerSet: false };
      this.keys.set(keyId, st);
    }
    const wait = st.lastPaint + this.minIntervalMs - this.now();
    if (wait <= 0 && !st.timerSet) {
      st.pending = null;
      this.run(st, paint);
      return;
    }
    st.pending = paint;
    if (!st.timerSet) {
      st.timerSet = true;
      const state = st;
      this.schedule(() => {
        state.timerSet = false;
        const p = state.pending;
        state.pending = null;
        if (p) this.run(state, p);
      }, Math.max(0, wait));
    }
  }

  // Drops a paint still waiting for its interval (the key disappeared).
  cancel(keyId: string): void {
    const st = this.keys.get(keyId);
    if (st) st.pending = null;
  }

  private run(st: KeyState, paint: Paint): void {
    st.lastPaint = this.now();
    try {
      const r = paint();
      if (r && typeof (r as Promise<void>).catch === "function") {
        (r as Promise<void>).catch(() => undefined);
      }
    } catch {
      // A failing paint must not block later ones.
    }
  }
}
