// SPDX-License-Identifier: GPL-2.0-or-later
import { describe, expect, it, vi } from "vitest";
import { FieldCache } from "./fields";
import { FakeVendor } from "./vendor";

const state = (clockRunning: boolean) => ({ result: "ok" as const, state: { protocol: 1, clockRunning } as never });

describe("FieldCache", () => {
  it("is empty before the first sync", () => {
    const cache = new FieldCache(new FakeVendor());
    expect(cache.get("home.score")).toBeUndefined();
    expect(cache.get("clock")).toBeUndefined();
    expect(cache.clockRunning()).toBe(false);
    expect(cache.connected()).toBe(false);
  });

  it("seeds every field from GetFields on connect and reconnect", async () => {
    const vendor = new FakeVendor();
    vendor.replies["GetFields"] = { result: "ok", fields: { clock: "12:34", "home.score": "3", period: "2" } };
    vendor.replies["GetState"] = state(true);
    const cache = new FieldCache(vendor);
    cache.start();
    await vendor.connect();
    expect(cache.get("clock")).toBe("12:34");
    expect(cache.get("home.score")).toBe("3");
    expect(cache.get("period")).toBe("2");
    expect(cache.clockRunning()).toBe(true);

    vendor.replies["GetFields"] = { result: "ok", fields: { clock: "08:00", period: "1" } };
    vendor.replies["GetState"] = state(false);
    await vendor.connect();
    expect(cache.get("clock")).toBe("08:00");
    expect(cache.get("home.score")).toBeUndefined(); // replaced, not merged
    expect(cache.clockRunning()).toBe(false);
  });

  it("applies StateChanged.changed and keeps untouched fields", () => {
    const vendor = new FakeVendor();
    const cache = new FieldCache(vendor);
    cache.start();
    vendor.emit("StateChanged", { changed: { clock: "18:00", "home.score": "3" }, clockRunning: true, matchEnded: false });
    vendor.emit("StateChanged", { changed: { period: "1" }, clockRunning: false, matchEnded: false });
    expect(cache.get("clock")).toBe("18:00");
    expect(cache.get("home.score")).toBe("3");
    expect(cache.get("period")).toBe("1");
    expect(cache.get("away.score")).toBeUndefined();
    expect(cache.clockRunning()).toBe(false);
  });

  it("applies ScoreChanged to home.score or away.score", () => {
    const vendor = new FakeVendor();
    const cache = new FieldCache(vendor);
    cache.start();
    vendor.emit("ScoreChanged", { team: "home", score: 4, homeScore: 4, awayScore: 2 });
    expect(cache.get("home.score")).toBe("4");
    expect(cache.get("away.score")).toBeUndefined();
    vendor.emit("ScoreChanged", { team: "away", score: 3, homeScore: 4, awayScore: 3 });
    expect(cache.get("away.score")).toBe("3");
  });

  it("does not take the period from PeriodEnded", () => {
    const vendor = new FakeVendor();
    const cache = new FieldCache(vendor);
    cache.start();
    vendor.emit("StateChanged", { changed: { period: "2" }, clockRunning: false, matchEnded: false });
    vendor.emit("PeriodEnded", { period: 1, label: "1" });
    expect(cache.get("period")).toBe("2");
  });

  it("blanks every field and the running flag on disconnect, and repaints on reconnect", async () => {
    const vendor = new FakeVendor();
    vendor.replies["GetFields"] = { result: "ok", fields: { clock: "12:34" } };
    vendor.replies["GetState"] = state(true);
    const cache = new FieldCache(vendor);
    cache.start();
    vendor.setConnected(true);
    await vendor.connect();
    expect(cache.connected()).toBe(true);
    const changed = vi.fn();
    cache.onChange(changed);

    vendor.setConnected(false);
    expect(cache.connected()).toBe(false);
    expect(cache.get("clock")).toBeUndefined();
    expect(cache.clockRunning()).toBe(false);
    expect(changed).toHaveBeenCalledTimes(1);

    // A late event while offline must not resurrect anything either way: reconnect repaints.
    vendor.setConnected(true);
    await vendor.connect();
    expect(cache.get("clock")).toBe("12:34");
    expect(cache.clockRunning()).toBe(true);
    expect(changed.mock.calls.length).toBeGreaterThan(1);
  });

  it("does not resurrect values the client still holds after a disconnect", async () => {
    const vendor = new FakeVendor();
    vendor.replies["GetFields"] = { result: "ok", fields: { clock: "12:34" } };
    const cache = new FieldCache(vendor);
    cache.start();
    await vendor.connect();
    vendor.setConnected(false);
    // The vendor still returns the old value from getField, but no sync happened.
    expect(vendor.getField("clock")).toBe("12:34");
    expect(cache.get("clock")).toBeUndefined();
  });

  it("treats a stat the sport does not use as unknown", async () => {
    const vendor = new FakeVendor();
    vendor.replies["GetFields"] = { result: "ok", fields: { clock: "10:00" } };
    const cache = new FieldCache(vendor);
    cache.start();
    await vendor.connect();
    expect(cache.get("home.fouls")).toBeUndefined();
  });

  it("fires onChange after StateChanged, ScoreChanged and sync", async () => {
    const vendor = new FakeVendor();
    const cache = new FieldCache(vendor);
    const changed = vi.fn();
    cache.onChange(changed);
    cache.start();
    vendor.emit("StateChanged", { changed: { clock: "1:00" }, clockRunning: false, matchEnded: false });
    vendor.emit("ScoreChanged", { team: "home", score: 1, homeScore: 1, awayScore: 0 });
    await vendor.connect();
    expect(changed).toHaveBeenCalledTimes(3);
  });

  it("keeps notifying the other listeners when one throws", () => {
    const vendor = new FakeVendor();
    const logged: string[] = [];
    const cache = new FieldCache(vendor, (m) => logged.push(m));
    cache.start();
    const seen = vi.fn();
    cache.onChange(() => { throw new Error("boom"); });
    cache.onChange(seen);
    expect(() => vendor.setConnected(true)).not.toThrow();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(logged.length).toBe(1);
  });
});
