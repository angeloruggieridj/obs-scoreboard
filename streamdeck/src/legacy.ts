// SPDX-License-Identifier: GPL-2.0-or-later
import type { FieldCache } from "./fields";
import type { ActionSettings } from "./settings";

const STATS = ["score", "shots", "fouls", "fouls2"];

// The title a legacy key shows. Pure: an unknown value is "" (never "0").
export function legacyTitle(id: string, s: ActionSettings, cache: FieldCache): string {
  const team = s.team === "away" ? "away" : "home";
  if (id.startsWith("clock-")) return cache.get("clock") ?? "";
  if (id.startsWith("period-")) return cache.get("period") ?? "";
  if (id === "score") return cache.get(`${team}.score`) ?? "";
  if (id === "stat") {
    const stat = STATS.includes(s.stat ?? "") ? (s.stat as string) : "shots";
    return cache.get(`${team}.${stat}`) ?? "";
  }
  return "";
}
