// SPDX-License-Identifier: GPL-2.0-or-later
import { describe, expect, it, vi } from "vitest";
import { FieldCache } from "./fields";
import { KeyController, type KeyAction } from "./keyController";
import { RepaintLimiter } from "./limiter";
import { ConfirmPress } from "./keys";
import { FakeVendor } from "./vendor";

const flush = () => new Promise((r) => setTimeout(r, 0));
const decode = (uri: string) => decodeURIComponent(uri.replace("data:image/svg+xml;charset=utf8,", ""));

function setup(kind: "display" | "clock" | "counter" | "match") {
  const vendor = new FakeVendor();
  const cache = new FieldCache(vendor);
  cache.start();
  let t = 0;
  const timers: { at: number; fn: () => void }[] = [];
  const schedule = (fn: () => void, ms: number) => timers.push({ at: t + ms, fn });
  const limiter = new RepaintLimiter(100, () => t, schedule);
  const confirm = new ConfirmPress(3000, () => t);
  const ctl = new KeyController(vendor, cache, limiter, kind, confirm, schedule);
  const advance = (ms: number) => {
    t += ms;
    for (const x of timers.filter((x) => x.at <= t)) { timers.splice(timers.indexOf(x), 1); x.fn(); }
  };
  const action = (id: string): KeyAction & { images: string[]; setImage: ReturnType<typeof vi.fn>; showAlert: ReturnType<typeof vi.fn> } => {
    const images: string[] = [];
    return { id, images, setImage: vi.fn(async (u: string) => { images.push(decode(u)); }), showAlert: vi.fn(async () => {}) };
  };
  const state = (changed: Record<string, string>, clockRunning = false) =>
    vendor.emit("StateChanged", { changed, clockRunning, matchEnded: false });
  return { vendor, cache, ctl, action, state, advance };
}

describe("KeyController", () => {
  it("counter press sends AddStat and paints only when StateChanged arrives", async () => {
    const { vendor, cache, ctl, action, state, advance } = setup("counter");
    vendor.setConnected(true);
    state({ "home.shots": "1" });
    const a = action("a");
    await ctl.appear(a, { team: "home", stat: "shots", delta: 1 });
    await flush();
    const before = a.images.length;
    await ctl.press(a, { team: "home", stat: "shots", delta: 1 });
    await flush();
    expect(vendor.calls.map((c) => c.type)).toContain("AddStat");
    expect(a.images.length).toBe(before);
    advance(200);
    state({ "home.shots": "2" });
    expect(cache.get("home.shots")).toBe("2");
    await flush();
    expect(a.images.length).toBe(before + 1);
    expect(a.images[a.images.length - 1]).toContain(">2<");
  });

  it("calls showAlert on a rejected reply", async () => {
    const { vendor, ctl, action } = setup("counter");
    vendor.replies["AddStat"] = { result: "rejected", error: "nope" };
    const a = action("a");
    await ctl.press(a, { team: "home", stat: "shots", delta: 1 });
    expect(a.showAlert).toHaveBeenCalledTimes(1);
  });

  it("end-match: first press sends nothing and shows PRESS AGAIN, second sends EndMatch", async () => {
    const { vendor, ctl, action, advance } = setup("match");
    vendor.setConnected(true);
    const a = action("m");
    await ctl.appear(a, { op: "end-match" });
    advance(200);
    await ctl.press(a, { op: "end-match" });
    await flush();
    expect(vendor.calls.length).toBe(0);
    expect(a.images[a.images.length - 1]).toContain("PRESS AGAIN");
    advance(1000);
    await ctl.press(a, { op: "end-match" });
    expect(vendor.calls.map((c) => c.type)).toEqual(["EndMatch"]);
  });

  it("end-match: PRESS AGAIN disappears after 3 s", async () => {
    const { vendor, ctl, action, advance } = setup("match");
    vendor.setConnected(true);
    const a = action("m");
    await ctl.appear(a, { op: "end-match", text: "END" });
    await ctl.press(a, { op: "end-match", text: "END" });
    advance(3100);
    await flush();
    advance(200);
    await flush();
    expect(a.images[a.images.length - 1]).not.toContain("PRESS AGAIN");
  });

  it("display press sends nothing", async () => {
    const { vendor, ctl, action } = setup("display");
    await ctl.press(action("d"), {});
    expect(vendor.calls.length).toBe(0);
  });

  it("home and away counters paint different values", async () => {
    const { vendor, ctl, action, state } = setup("counter");
    vendor.setConnected(true);
    state({ "home.score": "3", "away.score": "5" });
    const h = action("h"), w = action("w");
    await ctl.appear(h, { team: "home", stat: "score" });
    await ctl.appear(w, { team: "away", stat: "score" });
    await flush();
    expect(h.images[h.images.length - 1]).toContain(">3<");
    expect(w.images[w.images.length - 1]).toContain(">5<");
  });

  it("disconnect paints empty values and the neutral background", async () => {
    const { vendor, ctl, action, state, advance } = setup("clock");
    vendor.setConnected(true);
    state({ clock: "12:34" }, true);
    const a = action("c");
    await ctl.appear(a, { op: "toggle", runColor: "#00aa00", stopColor: "#aa0000" });
    await flush();
    expect(a.images[a.images.length - 1]).toContain("#00aa00");
    expect(a.images[a.images.length - 1]).toContain("12:34");
    vendor.setConnected(false);
    advance(200);
    await flush();
    const last = a.images[a.images.length - 1];
    expect(last).not.toContain("12:34");
    expect(last).not.toContain("#00aa00");
    expect(last).not.toContain("#aa0000");
  });

  it("stopped clock uses stopColor", async () => {
    const { vendor, ctl, action, state } = setup("clock");
    vendor.setConnected(true);
    state({ clock: "01:00" }, false);
    const a = action("c");
    await ctl.appear(a, { op: "toggle", runColor: "#00aa00", stopColor: "#aa0000" });
    await flush();
    expect(a.images[a.images.length - 1]).toContain("#aa0000");
  });

  it("does not repaint when the face is unchanged", async () => {
    const { vendor, ctl, action, state } = setup("display");
    vendor.setConnected(true);
    state({ clock: "10:00" });
    const a = action("d");
    await ctl.appear(a, {});
    await flush();
    state({ "home.score": "1" });
    state({ clock: "10:00" });
    await flush();
    expect(a.setImage).toHaveBeenCalledTimes(1);
  });

  it("paints at most 10 times per second when the clock changes fast", async () => {
    const { vendor, ctl, action, state, advance } = setup("display");
    vendor.setConnected(true);
    const a = action("d");
    await ctl.appear(a, {});
    for (let i = 0; i < 100; i++) { state({ clock: `00:${String(i).padStart(2, "0")}` }); advance(10); await flush(); }
    advance(200);
    await flush();
    expect(a.setImage.mock.calls.length).toBeLessThanOrEqual(11);
    expect(a.setImage.mock.calls.length).toBeGreaterThan(3);
  });

  it("forget stops painting a disappeared key", async () => {
    const { vendor, ctl, action, state } = setup("display");
    vendor.setConnected(true);
    const a = action("d");
    await ctl.appear(a, {});
    await flush();
    const n = a.setImage.mock.calls.length;
    ctl.forget(a.id);
    state({ clock: "09:09" });
    await flush();
    expect(a.setImage.mock.calls.length).toBe(n);
  });

  it("a stale PRESS AGAIN timer does not wipe a fresh prompt", async () => {
    const { vendor, ctl, action, advance } = setup("match");
    vendor.setConnected(true);
    const a = action("m");
    const st = { op: "end-match" };
    await ctl.appear(a, st);
    await ctl.press(a, st); // t=0, timer T1 at 3000
    advance(2900);
    await ctl.press(a, st); // sends EndMatch
    advance(50);
    await ctl.press(a, st); // t=2950: a new first press, prompt shown again
    advance(100); // t=3050: T1 fires
    await flush();
    advance(150);
    await flush();
    expect(vendor.calls.map((c) => c.type)).toEqual(["EndMatch"]);
    expect(a.images[a.images.length - 1]).toContain("PRESS AGAIN");
  });

  it("a paint pending at forget time never reaches setImage", async () => {
    const { vendor, ctl, action, state, advance } = setup("display");
    vendor.setConnected(true);
    const a = action("d");
    await ctl.appear(a, {});
    state({ clock: "01:01" }); // throttled: pending
    ctl.forget(a.id);
    advance(500);
    await flush();
    expect(a.setImage).toHaveBeenCalledTimes(1);
  });

  it("a confirm timer of a forgotten key paints nothing", async () => {
    const { vendor, ctl, action, advance } = setup("match");
    vendor.setConnected(true);
    const a = action("m");
    await ctl.appear(a, { op: "end-match" });
    await ctl.press(a, { op: "end-match" });
    const n = a.setImage.mock.calls.length;
    ctl.forget(a.id);
    advance(5000);
    await flush();
    expect(a.setImage.mock.calls.length).toBe(n);
  });

  it("a press on a forgotten key does not re-register it", async () => {
    const { vendor, ctl, action, state, advance } = setup("counter");
    vendor.setConnected(true);
    const a = action("c");
    await ctl.appear(a, { team: "home", stat: "shots" });
    ctl.forget(a.id);
    await ctl.press(a, { team: "home", stat: "shots" });
    advance(500);
    const n = a.setImage.mock.calls.length;
    state({ "home.shots": "9" });
    advance(500);
    await flush();
    expect(a.setImage.mock.calls.length).toBe(n);
  });

  it("a request that throws alerts and logs", async () => {
    const { vendor, action } = setup("counter");
    const logs: string[] = [];
    vendor.request = async () => { throw new Error("boom"); };
    const ctl = new KeyController(vendor, new FieldCache(vendor), new RepaintLimiter(), "counter", undefined, undefined, (m) => logs.push(m));
    const a = action("c");
    await ctl.press(a, { team: "home", stat: "shots" });
    expect(a.showAlert).toHaveBeenCalledTimes(1);
    expect(logs.length).toBe(1);
  });

  it("an error result alerts and logs; a confirmation result alerts", async () => {
    const { vendor, action } = setup("counter");
    const logs: string[] = [];
    const ctl = new KeyController(vendor, new FieldCache(vendor), new RepaintLimiter(), "counter", undefined, undefined, (m) => logs.push(m));
    const a = action("c");
    vendor.throwOn.add("AddStat");
    await ctl.press(a, { team: "home", stat: "shots" });
    expect(a.showAlert).toHaveBeenCalledTimes(1);
    expect(logs.length).toBe(1);
    vendor.throwOn.clear();
    vendor.replies["AddStat"] = { result: "confirmation" };
    await ctl.press(a, { team: "home", stat: "shots" });
    expect(a.showAlert).toHaveBeenCalledTimes(2);
  });

  it("a settings change repaints with the new settings", async () => {
    const { vendor, ctl, action, state, advance } = setup("counter");
    vendor.setConnected(true);
    state({ "home.score": "3", "away.score": "5" });
    const a = action("c");
    await ctl.appear(a, { team: "home", stat: "score" });
    advance(200);
    await ctl.appear(a, { team: "away", stat: "score" });
    advance(200);
    await flush();
    expect(a.images[a.images.length - 1]).toContain(">5<");
  });

  it("a value with a lone surrogate or control character does not break render nor the other keys", async () => {
    const { vendor, ctl, action, state, advance } = setup("display");
    vendor.setConnected(true);
    const bad = action("bad");
    const good = action("good");
    await ctl.appear(bad, { text: "{HOME_NAME}" });
    await ctl.appear(good, { text: "{CLOCK}" });
    await flush();
    advance(200);
    expect(() => state({ "home.name": "A\ud800\u0001B", clock: "10:00" })).not.toThrow();
    await flush();
    expect(good.images.at(-1)).toContain("10:00");
    expect(bad.images.at(-1)).toContain("A�B");
  });

  it("repaints a static face after a rejected setImage", async () => {
    const { vendor, ctl, action, advance } = setup("display");
    vendor.setConnected(true);
    const a = action("a");
    a.setImage.mockRejectedValueOnce(new Error("device busy"));
    await ctl.appear(a, { text: "X" });
    await flush();
    expect(a.images.length).toBe(0);
    advance(200);
    ctl.repaintAll();
    await flush();
    expect(a.images.length).toBe(1);
  });
});
