// SPDX-License-Identifier: GPL-2.0-or-later
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { command } from "./settings";
import { renderTemplate, TOKENS } from "./tokens";

// The manifest lives next to the source; these tests are a drift guard for the property inspectors
// (finding 5): every parameterised action must point at an existing inspector file.
const sdPlugin = new URL("../com.angeloruggieri.obs-scoreboard.sdPlugin/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", sdPlugin), "utf8")) as {
  UUID: string;
  Name: string;
  Author: string;
  Category: string;
  URL?: string;
  Description?: string;
  PropertyInspectorPath?: string;
  Actions: {
    UUID: string;
    Name: string;
    Icon: string;
    Tooltip?: string;
    VisibleInActionsList?: boolean;
    States?: { Image?: string }[];
    PropertyInspectorPath?: string;
  }[];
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
  bindInsertMenu: (menu: EventTarget & { value: string }, onInsert: (token: string) => void) => void;
};
const keytext = loadKeytext();

describe("Insert value menu", () => {
  // The value setter of sdpi-select fires an event on every assignment, as modelled here.
  const makeMenu = (events: string[]) => {
    const t = new EventTarget();
    let v = "";
    const menu = Object.assign(t, {}) as EventTarget & { value: string };
    Object.defineProperty(menu, "value", {
      get: () => v,
      set: (x: string) => { if (v !== x) { v = x; for (const e of events) t.dispatchEvent(new Event(e)); } },
    });
    return menu;
  };
  for (const ev of ["valuechange", "change", "input"]) {
    it(`inserts exactly once per choice on "${ev}" and never for the empty value`, () => {
      const menu = makeMenu([ev]);
      const got: string[] = [];
      keytext.bindInsertMenu(menu, (t) => got.push(t));
      menu.value = "CLOCK";
      expect(got).toEqual(["CLOCK"]);
      menu.value = "";
      menu.dispatchEvent(new Event(ev));
      expect(got).toEqual(["CLOCK"]);
      menu.value = "PERIOD";
      expect(got).toEqual(["CLOCK", "PERIOD"]);
    });
  }
  it("does not insert twice when the select fires all three events", () => {
    const menu = makeMenu(["valuechange", "change", "input"]);
    const got: string[] = [];
    keytext.bindInsertMenu(menu, (t) => got.push(t));
    menu.value = "HOME_SCORE";
    expect(got).toEqual(["HOME_SCORE"]);
  });
});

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

  describe("store readiness", () => {
    const visible = manifest.Actions.filter((a) => a.VisibleInActionsList !== false);
    const LEGACY = [
      "clock-toggle", "clock-start", "clock-stop", "clock-reset", "clock-adjust", "clock-set", "period-next",
      "period-prev", "score", "stat", "set-team-name", "penalty-add", "penalty-edit", "penalty-cancel",
      "penalty-cancel-active", "stoppage-set", "stoppage-add", "new-match", "end-match",
    ];
    const hasImage = (rel: string): boolean =>
      [".svg", ".png"].some((ext) => existsSync(fileURLToPath(new URL(rel + ext, sdPlugin))));

    it("uses the decided name, author, category and repository url", () => {
      expect(manifest.Name).toBe("ScoreBoard Control");
      expect(manifest.Author).toBe("Angelo Ruggieri");
      expect(manifest.Category).toBe("ScoreBoard Control");
      expect(manifest.URL).toBe("https://github.com/angeloruggieridj/obs-scoreboard");
      expect(manifest.Description).toBeTruthy();
      expect(manifest.UUID).toBe("com.angeloruggieri.obs-scoreboard");
    });

    it("lists exactly the four configurable actions", () => {
      expect(visible.map((a) => suffix(a.UUID)).sort()).toEqual([...KEY_ACTIONS].sort());
    });

    it("gives every visible action a tooltip, list icon, key image and inspector", () => {
      for (const a of visible) {
        expect(a.Tooltip, a.UUID).toBeTruthy();
        expect(hasImage(a.Icon), `list icon ${a.Icon}`).toBe(true);
        expect(a.Icon.includes("/" + suffix(a.UUID) + "/"), `own icon for ${a.UUID}`).toBe(true);
        expect(a.States?.[0]?.Image, a.UUID).toBeTruthy();
        expect(hasImage(a.States![0]!.Image!), `key image ${a.States![0]!.Image}`).toBe(true);
        expect(a.PropertyInspectorPath, a.UUID).toBeTruthy();
      }
    });

    it("uses white-stroke transparent SVG list icons and 72 px SVG key images for the visible actions", () => {
      for (const a of visible) {
        const list = readFileSync(new URL(a.Icon + ".svg", sdPlugin), "utf8");
        expect(list).toMatch(/width="20" height="20"/);
        expect(list).toContain('stroke="#FFFFFF"');
        expect(list).not.toMatch(/<rect[^>]*fill="(?!none)/);
        const key = readFileSync(new URL(a.States![0]!.Image! + ".svg", sdPlugin), "utf8");
        expect(key).toMatch(/width="72" height="72"/);
      }
    });

    it("keeps the 19 legacy actions, hidden from the actions list", () => {
      for (const id of LEGACY) {
        const a = manifest.Actions.find((x) => suffix(x.UUID) === id);
        expect(a, `missing legacy action ${id}`).toBeDefined();
        expect(a!.VisibleInActionsList, id).toBe(false);
      }
      expect(manifest.Actions.length).toBe(LEGACY.length + KEY_ACTIONS.length);
    });

    it("never reads manifest.json at runtime from the plugin sources", () => {
      const dir = fileURLToPath(new URL(".", import.meta.url));
      for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts") && !n.endsWith(".test.ts"))) {
        expect(readFileSync(dir + f, "utf8"), f).not.toMatch(/manifest.json/);
      }
    });

    const pngSize = (rel: string): [number, number] => {
      const b = readFileSync(new URL(rel, sdPlugin));
      expect(b.subarray(1, 4).toString()).toBe("PNG");
      return [b.readUInt32BE(16), b.readUInt32BE(20)];
    };
    it("ships the plugin icon at 256 and 512 px and the category icon at 28 and 56 px", () => {
      expect(pngSize("imgs/plugin/marketplace.png")).toEqual([256, 256]);
      expect(pngSize("imgs/plugin/marketplace@2x.png")).toEqual([512, 512]);
      expect(pngSize("imgs/plugin/category-icon.png")).toEqual([28, 28]);
      expect(pngSize("imgs/plugin/category-icon@2x.png")).toEqual([56, 56]);
    });

    describe("localization", () => {
      const load = (lang: string) =>
        JSON.parse(readFileSync(new URL(`${lang}.json`, sdPlugin), "utf8")) as Record<string, any>;
      for (const lang of ["en", "it"]) {
        it(`${lang}.json translates every string of the visible actions`, () => {
          const loc = load(lang);
          expect(loc.Name).toBeTruthy();
          expect(loc.Description).toBeTruthy();
          for (const a of visible) {
            expect(loc[a.UUID]?.Name, `${lang} name ${a.UUID}`).toBeTruthy();
            expect(loc[a.UUID]?.Tooltip, `${lang} tooltip ${a.UUID}`).toBeTruthy();
          }
        });
      }
      it("covers every label and option of the four key inspectors", () => {
        const en = load("en").Localization as Record<string, string>;
        for (const id of KEY_ACTIONS) {
          const html = readFileSync(new URL(`ui/${id}.html`, sdPlugin), "utf8");
          const texts = [
            ...[...html.matchAll(/label="([^"]+)"/g)].map((m) => m[1]!),
            ...[...html.matchAll(/<(?:option|summary)[^>]*>([^<]+)</g)].map((m) => m[1]!.trim()),
          ];
          for (const t of texts.filter((x) => /[A-Za-z]{2}/.test(x))) expect(en[t], `${id}: no localization for "${t}"`).toBeDefined();
        }
      });

      it("shows the first-run hint and opens Connection in the four key inspectors", () => {
        const en = load("en").Localization as Record<string, string>;
        const hint = "Keys stay blank until OBS is connected. Open Connection below.";
        expect(en[hint]).toBeDefined();
        for (const id of KEY_ACTIONS) {
          const html = readFileSync(new URL(`ui/${id}.html`, sdPlugin), "utf8");
          expect(html, id).toContain(hint);
          expect(html, id).toMatch(/<details open>/);
        }
      });

      it("uses only sdpi-components controls and a readable Connection section in the four key inspectors", () => {
        for (const id of KEY_ACTIONS) {
          const html = readFileSync(new URL(`ui/${id}.html`, sdPlugin), "utf8");
          expect(html, `${id}: native select`).not.toMatch(/<select/);
          expect(html, `${id}: native color input`).not.toMatch(/<input[^>]*type=["']?color/);
          expect(html, `${id}: details styled`).toMatch(/summary\s*\{[^}]*color:\s*#d8d8d8/);
          expect(html, `${id}: details text styled`).toMatch(/details\s*\{[^}]*color:\s*#969696/);
        }
        for (const id of KEY_ACTIONS) {
          const html = readFileSync(new URL(`ui/${id}.html`, sdPlugin), "utf8");
          const tags = [...html.matchAll(/<sdpi-select\b[^>]*>/g)].map((m) => m[0]).filter((t) => /\bid="insert"/.test(t));
          expect(tags, `${id}: insert menu`).toHaveLength(1);
          expect(tags[0], `${id}: insert menu must not persist`).not.toMatch(/\bsetting\s*=/);
        }
      });

      it("packages bin, ui, imgs, manifest and language files but not sources", () => {
        const ignore = readFileSync(new URL(".sdignore", sdPlugin), "utf8");
        for (const p of ["/src/", "/scripts/", "/node_modules/", "*.test.ts"]) expect(ignore).toContain(p);
        for (const p of ["bin", "ui", "imgs", "manifest.json", "en.json", "it.json"]) {
          expect(ignore.split(/\r?\n/).some((l) => l.trim() === p || l.trim() === "/" + p)).toBe(false);
        }
      });

      it("has the same inspector keys in it.json as in en.json, all translated", () => {
        const en = load("en").Localization as Record<string, string>;
        const it_ = load("it").Localization as Record<string, string>;
        expect(Object.keys(en).length).toBeGreaterThan(20);
        expect(Object.keys(it_).sort()).toEqual(Object.keys(en).sort());
        for (const v of Object.values(it_)) expect(v).toBeTruthy();
      });
    });
  });
});
