// SPDX-License-Identifier: GPL-2.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIELD_KEYS, TOKENS, renderTemplate } from "./tokens";

describe("tokens", () => {
  it("has one token per field key of src/core/Fields.cpp", () => {
    const src = readFileSync(new URL("../../src/core/Fields.cpp", import.meta.url), "utf8");
    const block = /kKeys\s*=\s*\{([\s\S]*?)\};/.exec(src)?.[1] ?? "";
    const keys = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(FIELD_KEYS).toEqual(keys);
    expect(TOKENS.length).toBe(28);
  });

  it("names tokens by upper-casing and replacing dots", () => {
    expect(TOKENS.find((t) => t.key === "home.penalty1.time")?.token).toBe("HOME_PENALTY1_TIME");
  });

  const get = (key: string) => (key === "home.score" ? "2" : key === "away.score" ? "1" : undefined);

  it("renders known tokens case-insensitively", () => {
    expect(renderTemplate("G {home_score}-{AWAY_SCORE}", get)).toBe("G 2-1");
  });

  it("turns \\n into a line break", () => {
    expect(renderTemplate("A\\nB", get)).toBe("A\nB");
  });

  it("keeps an unknown token as typed", () => {
    expect(renderTemplate("{NOPE}", get)).toBe("{NOPE}");
  });

  it("renders a known token with an unknown value as empty", () => {
    expect(renderTemplate("{CLOCK}", () => undefined)).toBe("");
  });

  it("never throws on odd input", () => {
    for (const s of ["{", "}", "{}", "{HOME_SCORE", ""]) expect(renderTemplate(s, get)).toBe(s);
  });
});
