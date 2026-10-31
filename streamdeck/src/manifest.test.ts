// SPDX-License-Identifier: GPL-2.0-or-later
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { command } from "./settings";
import { renderTemplate, TOKENS } from "./tokens";

// The manifest lives next to the source; these tests are a drift guard for the property inspectors
// (finding 5): every parameterised action must point at an existing inspector file.
const sdPlugin = new URL("../com.angeloruggieri.obs-scoreboard.sdPlugin/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", sdPlugin), "utf8")) as {
  UUID: string;
  PropertyInspectorPath?: string;
  Actions: { UUID: string; PropertyInspectorPath?: string }[];
};

const PREFIX = "com.angeloruggieri.obs-scoreboard.";
const PARAMETERISED = [
  "clock-adjust",
  "clock-set",
  "period-next",
  "period-prev",
  "score",
  "stat",
  "set-team-name",
  "penalty-add",
  "penalty-edit",
  "penalty-cancel",
  "penalty-cancel-active",
  "stoppage-set",
  "stoppage-add",
  "new-match",
];
// The four configurable keys; each has its own inspector (ui/keytext.js is shared).
const KEY_ACTIONS = ["display", "clock", "counter", "match"];
const WITH_INSPECTOR = [...PARAMETERISED, ...KEY_ACTIONS];

// ui/keytext.js is a plain browser script that also exports for node.
// The package is "type": "module", so evaluate the script with a stand-in `module`.
const loadKeytext = (): typeof keytextShape => {
  const mod: { exports: unknown } = { exports: {} };
  const src = readFileSync(new URL("ui/keytext.js", sdPlugin), "utf8");
  new Function("module", src)(mod);
  return mod.exports as typeof keytextShape;
};
declare const keytextShape: {
  TOKENS: string[];
  MATCH_OPS: string[];
  CLOCK_OPS: string[];
  render: (template: string, values: Record<string, string>) => string;
};
const keytext = loadKeytext();

const suffix = (uuid: string): string => uuid.replace(PREFIX, "");

describe("manifest.json", () => {
  it("gives every action a unique uuid under the plugin uuid", () => {
    const uuids = manifest.Actions.map((a) => a.UUID);
    expect(new Set(uuids).size).toBe(uuids.length);
    for (const uuid of uuids) expect(uuid.startsWith(PREFIX)).toBe(true);
  });

  it("points every parameterised action at an existing property inspector", () => {
    for (const id of WITH_INSPECTOR) {
      const action = manifest.Actions.find((a) => suffix(a.UUID) === id);
      expect(action, `missing action ${id}`).toBeDefined();
      expect(action?.PropertyInspectorPath, `missing inspector for ${id}`).toBeTruthy();
      const file = fileURLToPath(new URL(action!.PropertyInspectorPath!, sdPlugin));
      expect(existsSync(file), `inspector file not found: ${action!.PropertyInspectorPath}`).toBe(true);
    }
  });

  it("leaves the empty-body actions without their own inspector (so the connection panel shows)", () => {
    const withInspector = manifest.Actions.filter((a) => a.PropertyInspectorPath).map((a) => suffix(a.UUID));
    expect(withInspector.sort()).toEqual([...WITH_INSPECTOR].sort());
  });

  it("keeps the plugin-level connection inspector", () => {
    expect(manifest.PropertyInspectorPath).toBe("ui/connection.html");
    const file = fileURLToPath(new URL(manifest.PropertyInspectorPath!, sdPlugin));
    expect(existsSync(file)).toBe(true);
  });

  it("keeps the token menu of ui/keytext.js equal to TOKENS", () => {
    expect(keytext.TOKENS).toEqual(TOKENS.map((t) => t.token));
  });

  it("offers only match and clock operations that map to a request", () => {
    for (const op of keytext.MATCH_OPS) {
      const sample = { team: "home", player: "7", option: "2", id: 1, tenths: 600, slot: 0, minutes: 2, name: "X" };
      expect(command(op, sample), `match op ${op}`).toBeDefined();
    }
    for (const op of keytext.CLOCK_OPS) {
      expect(command("clock-" + op, { minutes: 1, seconds: 0 }), `clock op ${op}`).toBeDefined();
    }
    expect(keytext.MATCH_OPS).toContain("end-match");
  });

  it("previews with the same rule as renderTemplate", () => {
    const values: Record<string, string> = { "home.score": "3", clock: "12:34" };
    for (const t of ["{HOME_SCORE}-{home_score}\n{CLOCK}", "{NOPE} {AWAY_SCORE}", "plain"]) {
      expect(keytext.render(t, values)).toBe(renderTemplate(t, (k) => values[k]));
    }
  });
  it("exposes host, port and password as global settings in each key inspector", () => {
    // Only actions without their own inspector get ui/connection.html, so the four key inspectors carry the fields.
    for (const id of KEY_ACTIONS) {
      const html = readFileSync(new URL(`ui/${id}.html`, sdPlugin), "utf8");
      for (const key of ["host", "port", "password"]) {
        const tag = new RegExp(String.raw`<sdpi-(?:textfield|password)\b[^>]*\bsetting="${key}"[^>]*>`).exec(html);
        expect(tag, `${id}: no ${key} field`).not.toBeNull();
        expect(/\sglobal(\s|>|=)/.test(tag![0]), `${id}: ${key} is not global`).toBe(true);
      }
    }
  });
});
