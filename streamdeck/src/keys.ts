// SPDX-License-Identifier: GPL-2.0-or-later
import type { FieldCache } from "./fields";
import type { JsonObject } from "./vendor";
import { command, type ActionSettings } from "./settings";
import { renderTemplate } from "./tokens";

export type KeyKind = "display" | "clock" | "counter" | "match";

export interface KeySettings extends ActionSettings {
  op?: string; // clock: toggle|start|stop|reset|adjust|set; match: a legacy id
  text?: string;
  caption?: string;
  runColor?: string; // "#rrggbb"
  stopColor?: string;
  textColor?: string;
}

const STATS = ["score", "shots", "fouls", "fouls2"];

// Pure kind + settings -> request mapping; reuses the legacy mapping so the two cannot drift.
export function keyCommand(kind: KeyKind, s: KeySettings): { type: string; data: JsonObject } | undefined {
  switch (kind) {
    case "clock": return s.op ? command("clock-" + s.op, s) : undefined;
    case "counter": return command("stat", s);
    case "match": return s.op ? command(s.op, s) : undefined;
    default: return undefined;
  }
}

// The token of the value of the chosen team and stat, e.g. {HOME_FOULS}.
function counterToken(s: KeySettings): string {
  const team = s.team === "away" ? "AWAY" : "HOME";
  const stat = STATS.includes(s.stat ?? "") ? (s.stat as string) : "shots";
  return `{${team}_${stat.toUpperCase()}}`;
}

function defaultText(kind: KeyKind, s: KeySettings): string {
  switch (kind) {
    case "counter": return counterToken(s);
    case "clock":
    case "display": return "{CLOCK}";
    default: return s.op === "period-next" || s.op === "period-prev" ? "{PERIOD}" : "";
  }
}

// What a key shows. An empty or absent text means the kind's default; a multi-line result is
// caption (first line) + value (the rest), a single line is the value under the `caption` setting.
export function keyText(kind: KeyKind, s: KeySettings, cache: FieldCache): { caption: string; value: string } {
  const typed = typeof s.text === "string" ? s.text : "";
  const rendered = renderTemplate(typed === "" ? defaultText(kind, s) : typed, (k) => cache.get(k));
  const lines = rendered.split("\n");
  if (lines.length > 1) return { caption: lines[0], value: lines.slice(1).join("\n") };
  return { caption: typeof s.caption === "string" ? s.caption : "", value: rendered };
}

// A key that needs a second press within the window (end-match). A true press resets that key.
export class ConfirmPress {
  private readonly last = new Map<string, number>();

  constructor(
    private readonly windowMs = 3000,
    private readonly now: () => number = Date.now,
  ) {}

  release(keyId: string): void { this.last.delete(keyId); }

  press(keyId: string): boolean {
    const t = this.now();
    const prev = this.last.get(keyId);
    if (prev !== undefined && t - prev <= this.windowMs) {
      this.last.delete(keyId);
      return true;
    }
    this.last.set(keyId, t);
    return false;
  }
}
