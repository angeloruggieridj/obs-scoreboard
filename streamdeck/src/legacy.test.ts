// SPDX-License-Identifier: GPL-2.0-or-later
import { describe, expect, it } from "vitest";
import { FieldCache } from "./fields";
import { legacyTitle } from "./legacy";
import { FakeVendor } from "./vendor";

function cacheWith(changed: Record<string, string>): FieldCache {
  const vendor = new FakeVendor();
  const cache = new FieldCache(vendor);
  cache.start();
  vendor.emit("StateChanged", { changed, clockRunning: false, matchEnded: false });
  return cache;
}

describe("legacyTitle", () => {
  const cache = cacheWith({
    clock: "12:34", period: "2", "home.score": "3", "away.score": "5",
    "home.shots": "7", "away.shots": "8", "home.fouls": "1", "away.fouls": "2",
    "home.fouls2": "0", "away.fouls2": "4",
  });

  it("shows the away score on a score key set to away", () => {
    expect(legacyTitle("score", { team: "away" }, cache)).toBe("5");
  });
  it("shows home and away independently for two keys", () => {
    expect(legacyTitle("score", {}, cache)).toBe("3");
    expect(legacyTitle("score", { team: "home" }, cache)).toBe("3");
    expect(legacyTitle("score", { team: "away" }, cache)).toBe("5");
  });
  it("shows shots, fouls and fouls2 of the chosen team", () => {
    expect(legacyTitle("stat", {}, cache)).toBe("7");
    expect(legacyTitle("stat", { stat: "shots", team: "away" }, cache)).toBe("8");
    expect(legacyTitle("stat", { stat: "fouls", team: "home" }, cache)).toBe("1");
    expect(legacyTitle("stat", { stat: "fouls2", team: "away" }, cache)).toBe("4");
    expect(legacyTitle("stat", { stat: "score", team: "away" }, cache)).toBe("5");
  });
  it("shows empty for a stat the sport does not use", () => {
    const c = cacheWith({ "home.score": "1" });
    expect(legacyTitle("stat", { stat: "fouls2" }, c)).toBe("");
    expect(legacyTitle("stat", {}, c)).toBe("");
  });
  it("shows empty before the first sync", () => {
    const c = new FieldCache(new FakeVendor());
    expect(legacyTitle("score", { team: "away" }, c)).toBe("");
    expect(legacyTitle("clock-toggle", {}, c)).toBe("");
  });
  it("shows the clock on every clock action and the period on period actions", () => {
    for (const id of ["clock-toggle", "clock-start", "clock-stop", "clock-reset", "clock-adjust", "clock-set"])
      expect(legacyTitle(id, {}, cache)).toBe("12:34");
    for (const id of ["period-next", "period-prev"]) expect(legacyTitle(id, {}, cache)).toBe("2");
  });
  it("shows nothing on penalty, stoppage, team-name, end-match and new-match", () => {
    for (const id of ["penalty-add", "penalty-edit", "penalty-cancel", "penalty-cancel-active",
      "stoppage-set", "stoppage-add", "set-team-name", "end-match", "new-match"])
      expect(legacyTitle(id, {}, cache)).toBe("");
  });
});
