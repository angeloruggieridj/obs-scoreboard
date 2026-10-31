// SPDX-License-Identifier: GPL-2.0-or-later
import { describe, expect, it } from "vitest";
import { RepaintLimiter } from "./limiter.js";

// Fake clock and scheduler: timers fire when the clock is advanced.
function rig(minInterval?: number) {
  let t = 0;
  let timers: { at: number; fn: () => void }[] = [];
  const advance = (ms: number) => {
    const end = t + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const next = timers[0];
      if (!next || next.at > end) break;
      timers.shift();
      t = next.at;
      next.fn();
    }
    t = end;
  };
  const limiter = new RepaintLimiter(
    minInterval,
    () => t,
    (fn, ms) => {
      timers.push({ at: t + ms, fn });
    },
  );
  return { limiter, advance, now: () => t };
}

describe("RepaintLimiter", () => {
  it("paints the first submit immediately", () => {
    const { limiter } = rig();
    const painted: number[] = [];
    limiter.submit("k", () => { painted.push(1); });
    expect(painted).toEqual([1]);
  });

  it("coalesces ten submits inside 100 ms into the first and the last", () => {
    const { limiter, advance } = rig();
    const painted: number[] = [];
    for (let i = 0; i < 10; i++) {
      limiter.submit("k", () => { painted.push(i); });
      advance(5);
    }
    expect(painted).toEqual([0]);
    advance(100);
    expect(painted).toEqual([0, 9]);
  });

  it("limits each key independently", () => {
    const { limiter } = rig();
    const painted: string[] = [];
    limiter.submit("a", () => { painted.push("a1"); });
    limiter.submit("b", () => { painted.push("b1"); });
    limiter.submit("a", () => { painted.push("a2"); });
    expect(painted).toEqual(["a1", "b1"]);
  });

  it("never paints more than 10 times in one second for 100 submits", () => {
    const { limiter, advance, now } = rig();
    const times: number[] = [];
    for (let i = 0; i < 100; i++) {
      limiter.submit("k", () => {
        times.push(now());
      });
      advance(10);
    }
    expect(times.filter((t) => t < 1000).length).toBeLessThanOrEqual(10);
    expect(times.length).toBeGreaterThan(5);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(100);
  });

  it("swallows a failing paint without blocking the next one", async () => {
    const { limiter, advance } = rig();
    const painted: number[] = [];
    limiter.submit("k", () => Promise.reject(new Error("x")));
    advance(100);
    limiter.submit("k", () => { painted.push(2); });
    expect(painted).toEqual([2]);
    await Promise.resolve();
  });

  it("cancel drops a pending paint", () => {
    const { limiter, advance } = rig();
    const painted: string[] = [];
    limiter.submit("k", () => { painted.push("1"); });
    limiter.submit("k", () => { painted.push("2"); });
    limiter.cancel("k");
    advance(500);
    expect(painted).toEqual(["1"]);
  });
});
