// SPDX-License-Identifier: GPL-2.0-or-later
import { describe, expect, it, vi } from "vitest";
import { FieldCache } from "./fields";
import { KeyPainter } from "./keyPainter";
import { FakeVendor } from "./vendor";

function setup(id = "score") {
  const vendor = new FakeVendor();
  const cache = new FieldCache(vendor);
  cache.start();
  const painter = new KeyPainter(cache, id, true);
  const state = (changed: Record<string, string>) =>
    vendor.emit("StateChanged", { changed, clockRunning: false, matchEnded: false });
  const key = (keyId: string) => ({ id: keyId, setTitle: vi.fn(async () => {}) });
  return { vendor, cache, painter, state, key };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("KeyPainter", () => {
  it("gives two instances their own title from their own settings", async () => {
    const { painter, state, key } = setup();
    state({ "home.score": "3", "away.score": "5" });
    const home = key("a"), away = key("b");
    await painter.paint(home, { team: "home" });
    await painter.paint(away, { team: "away" });
    expect(home.setTitle).toHaveBeenCalledWith("3");
    expect(away.setTitle).toHaveBeenCalledWith("5");
  });

  it("does not call setTitle again when the title is unchanged", async () => {
    const { painter, state, key } = setup();
    state({ "home.score": "3" });
    const k = key("a");
    await painter.paint(k, {});
    await painter.paint(k, {});
    await painter.repaintAll();
    expect(k.setTitle).toHaveBeenCalledTimes(1);
  });

  it("repaints after a settings change", async () => {
    const { painter, state, key } = setup();
    state({ "home.score": "3", "away.score": "5" });
    const k = key("a");
    await painter.paint(k, { team: "home" });
    await painter.paint(k, { team: "away" });
    expect(k.setTitle).toHaveBeenLastCalledWith("5");
    expect(k.setTitle).toHaveBeenCalledTimes(2);
  });

  it("repaints every key after a cache change, using the cached settings", async () => {
    const { painter, state, key } = setup();
    state({ "home.score": "3", "away.score": "5" });
    const home = key("a"), away = key("b");
    await painter.paint(home, { team: "home" });
    await painter.paint(away, { team: "away" });
    state({ "home.score": "4", "away.score": "6" });
    await flush();
    expect(home.setTitle).toHaveBeenLastCalledWith("4");
    expect(away.setTitle).toHaveBeenLastCalledWith("6");
  });

  it("clears the memo after forget", async () => {
    const { painter, state, key } = setup();
    state({ "home.score": "3" });
    const k = key("a");
    await painter.paint(k, {});
    painter.forget("a");
    await painter.repaintAll();
    expect(k.setTitle).toHaveBeenCalledTimes(1); // forgotten keys are no longer repainted
    await painter.paint(k, {});
    expect(k.setTitle).toHaveBeenCalledTimes(2); // same title, painted again after forget
  });

  it("leaves the title alone while unknown and unpainted, blanks it once painted then unknown", async () => {
    const { painter, vendor, state, key } = setup();
    const k = key("a");
    await painter.paint(k, {});
    expect(k.setTitle).not.toHaveBeenCalled();
    state({ "home.score": "3" });
    await flush();
    expect(k.setTitle).toHaveBeenLastCalledWith("3");
    await vendor.connect();
    await vendor.disconnect();
    await flush();
    expect(k.setTitle).toHaveBeenLastCalledWith("");
  });

  it("does nothing for an action that shows no value", async () => {
    const { cache, key } = setup();
    const painter = new KeyPainter(cache, "end-match", false);
    const k = key("a");
    await painter.paint(k, {});
    expect(k.setTitle).not.toHaveBeenCalled();
  });
});
