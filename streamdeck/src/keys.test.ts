// SPDX-License-Identifier: GPL-2.0-or-later
import { describe, expect, it } from "vitest";
import { FieldCache } from "./fields";
import { ConfirmPress, keyCommand, keyText } from "./keys";
import { command } from "./settings";
import { FakeVendor } from "./vendor";

function cacheWith(changed: Record<string, string>): FieldCache {
  const vendor = new FakeVendor();
  const cache = new FieldCache(vendor);
  cache.start();
  vendor.emit("StateChanged", { changed, clockRunning: false, matchEnded: false });
  return cache;
}

const cache = cacheWith({
  clock: "12:34", period: "2", "home.score": "3", "away.score": "5",
  "home.fouls": "1", "away.fouls": "4", "home.name": "Lions",
});

describe("keyCommand", () => {
  it("maps clock ops to the legacy requests", () => {
    for (const op of ["toggle", "start", "stop", "reset"]) {
      expect(keyCommand("clock", { op })).toEqual(command("clock-" + op, {}));
    }
    expect(keyCommand("clock", { op: "adjust", minutes: 1 })).toEqual(command("clock-adjust", { minutes: 1 }));
    expect(keyCommand("clock", { op: "set", minutes: 20 })).toEqual(command("clock-set", { minutes: 20 }));
    expect(keyCommand("clock", { op: "adjust", minutes: 1 })?.type).toBe("ClockAdjust");
  });

  it("maps a counter to AddStat with team, stat and delta", () => {
    const s = { team: "away", stat: "fouls", delta: -1 };
    expect(keyCommand("counter", s)).toEqual(command("stat", s));
    expect(keyCommand("counter", s)?.type).toBe("AddStat");
    expect(keyCommand("counter", s)?.data).toMatchObject({ team: "away", stat: "fouls", delta: -1 });
    expect(keyCommand("counter", { team: "home", stat: "score" })?.data)
      .toMatchObject({ team: "home", stat: "score", delta: 1 });
  });

  it("maps match ops to the same requests as the legacy actions", () => {
    const cases: [string, object][] = [
      ["period-next", { confirmed: true }],
      ["penalty-add", { option: "2+2", player: "7", team: "away" }],
      ["stoppage-add", { minutes: 2 }],
      ["set-team-name", { team: "home", name: "Lions" }],
      ["new-match", { sport: "futsal", confirmed: true }],
      ["end-match", {}],
    ];
    for (const [op, s] of cases) {
      expect(keyCommand("match", { op, ...s })).toEqual(command(op, s));
      expect(keyCommand("match", { op, ...s })).toBeDefined();
    }
  });

  it("returns undefined for display and for an unknown op", () => {
    expect(keyCommand("display", { op: "toggle" })).toBeUndefined();
    expect(keyCommand("match", { op: "nope" })).toBeUndefined();
    expect(keyCommand("clock", { op: "nope" })).toBeUndefined();
    expect(keyCommand("match", {})).toBeUndefined();
  });
});

describe("keyText", () => {
  it("uses the typed text and keeps it when team or stat change", () => {
    const a = keyText("counter", { text: "{HOME_SCORE}!", team: "home", stat: "score" }, cache);
    const b = keyText("counter", { text: "{HOME_SCORE}!", team: "away", stat: "fouls" }, cache);
    expect(a).toEqual({ caption: "", value: "3!" });
    expect(b).toEqual(a);
  });

  it("defaults counter text to the value of the chosen team and stat", () => {
    expect(keyText("counter", { team: "away", stat: "score" }, cache).value).toBe("5");
    expect(keyText("counter", { team: "home", stat: "fouls", text: "" }, cache).value).toBe("1");
    // A stat the sport does not use is empty, never 0.
    expect(keyText("counter", { team: "home", stat: "shots" }, cache).value).toBe("");
  });

  it("defaults clock to {CLOCK} and period ops to {PERIOD}", () => {
    expect(keyText("clock", { op: "toggle" }, cache).value).toBe("12:34");
    expect(keyText("match", { op: "period-next" }, cache).value).toBe("2");
    expect(keyText("match", { op: "period-prev" }, cache).value).toBe("2");
    expect(keyText("match", { op: "end-match" }, cache).value).toBe("");
    expect(keyText("display", {}, cache).value).toBe("12:34");
  });

  it("splits a multi-line text into caption and value", () => {
    expect(keyText("display", { text: "{HOME_NAME}\n{HOME_SCORE}" }, cache))
      .toEqual({ caption: "Lions", value: "3" });
    expect(keyText("display", { text: "a\nb\nc" }, cache)).toEqual({ caption: "a", value: "b\nc" });
    expect(keyText("display", { text: "{CLOCK}", caption: "Time" }, cache))
      .toEqual({ caption: "Time", value: "12:34" });
  });

  it("tolerates missing text at runtime", () => {
    const s = { text: undefined } as unknown as { text?: string };
    expect(keyText("display", s, cache).value).toBe("12:34");
  });
});

describe("ConfirmPress", () => {
  it("needs a second press within 3 seconds", () => {
    let t = 0;
    const c = new ConfirmPress(3000, () => t);
    expect(c.press("k")).toBe(false);
    t = 2000;
    expect(c.press("k")).toBe(true);
    // State reset after a true.
    t = 2500;
    expect(c.press("k")).toBe(false);
    t = 6500;
    expect(c.press("k")).toBe(false);
    t = 10000;
    expect(c.press("k")).toBe(false);
  });

  it("keeps keys independent", () => {
    let t = 0;
    const c = new ConfirmPress(3000, () => t);
    expect(c.press("a")).toBe(false);
    t = 100;
    expect(c.press("b")).toBe(false);
    t = 200;
    expect(c.press("a")).toBe(true);
    expect(c.press("b")).toBe(true);
  });
});
