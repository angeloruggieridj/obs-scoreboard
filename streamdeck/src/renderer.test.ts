// SPDX-License-Identifier: GPL-2.0-or-later
import { describe, expect, it } from "vitest";
import { escapeXml, keySvg, svgDataUri } from "./renderer.js";

const face = (over: Partial<Parameters<typeof keySvg>[0]> = {}) => ({
  caption: "HOME",
  value: "3",
  background: "#101820",
  foreground: "#ffffff",
  ...over,
});

const fontSize = (svg: string): number => {
  const m = /class="value"[^>]*font-size="([\d.]+)"/.exec(svg);
  return Number(m![1]);
};

describe("renderer", () => {
  it("escapes & < > \" ' in every text", () => {
    expect(escapeXml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&apos;");
    const svg = keySvg(face({ caption: "A&B", value: "<b>" }));
    expect(svg).toContain("A&amp;B");
    expect(svg).toContain("&lt;b&gt;");
    expect(svg).not.toContain("<b>");
    const q = keySvg(face({ caption: `"x"`, value: `o'<script>` }));
    expect(q).not.toContain("<script>");
  });

  it("is well formed", () => {
    const svg = keySvg(face());
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.trimEnd().endsWith("</svg>")).toBe(true);
    expect(svg).toContain('viewBox="0 0 144 144"');
    expect(svg).not.toContain("NaN");
    expect(keySvg(face({ value: "" }))).not.toContain("NaN");
  });

  it("fits a long value by shrinking the font", () => {
    expect(fontSize(keySvg(face({ value: "12:34.5" })))).toBeLessThanOrEqual(
      fontSize(keySvg(face({ value: "7" }))),
    );
    expect(fontSize(keySvg(face({ value: "a very long team name" })))).toBeLessThanOrEqual(
      fontSize(keySvg(face({ value: "12:34.5" }))),
    );
  });

  it("draws a multi-line value", () => {
    const svg = keySvg(face({ value: "5\n4" }));
    expect(svg.match(/class="value"/g)).toHaveLength(2);
  });

  it("encodes as a data uri", () => {
    const uri = svgDataUri(keySvg(face()));
    expect(uri.startsWith("data:image/svg+xml;charset=utf8,")).toBe(true);
    expect(uri).not.toContain("<");
    expect(decodeURIComponent(uri.split(",").slice(1).join(","))).toBe(keySvg(face()));
  });
});
