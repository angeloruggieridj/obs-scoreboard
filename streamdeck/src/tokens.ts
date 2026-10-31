// SPDX-License-Identifier: GPL-2.0-or-later

// The vendor field keys, in the order of src/core/Fields.cpp (a test keeps the two in sync).
export const FIELD_KEYS: readonly string[] = [
  "clock",
  "period",
  "home.name",
  "away.name",
  "home.score",
  "away.score",
  "home.shots",
  "away.shots",
  "home.fouls",
  "away.fouls",
  "home.fouls2",
  "away.fouls2",
  "home.penalty1.player",
  "home.penalty1.time",
  "home.penalty1.label",
  "home.penalty2.player",
  "home.penalty2.time",
  "home.penalty2.label",
  "away.penalty1.player",
  "away.penalty1.time",
  "away.penalty1.label",
  "away.penalty2.player",
  "away.penalty2.time",
  "away.penalty2.label",
  "strength",
  "stoppage",
  "stoppage.announced",
  "playtime",
];

export interface Token {
  token: string; // without braces, e.g. HOME_SCORE
  key: string;
}

export const TOKENS: readonly Token[] = FIELD_KEYS.map((key) => ({
  token: key.toUpperCase().replace(/\./g, "_"),
  key,
}));

const BY_TOKEN = new Map(TOKENS.map((t) => [t.token, t.key]));

// Replaces {TOKEN} (case-insensitive) with the field value; a literal "\n" becomes a line break.
// Unknown tokens stay as typed; known tokens with an unknown value render empty.
export function renderTemplate(
  template: string,
  get: (key: string) => string | undefined,
): string {
  return String(template ?? "")
    .replace(/\n/g, "\n")
    .replace(/\{([A-Za-z0-9_]+)\}/g, (whole, name: string) => {
      const key = BY_TOKEN.get(name.toUpperCase());
      return key === undefined ? whole : (get(key) ?? "");
    });
}
