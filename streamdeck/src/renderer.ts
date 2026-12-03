// SPDX-License-Identifier: GPL-2.0-or-later
// Draws a key face as SVG. Pure: no Stream Deck SDK, no I/O.

export interface KeyFace {
  caption: string;
  value: string;
  background: string;
  foreground: string;
}

const SIZE = 144;
const PAD = 8;
const AVAILABLE_WIDTH = SIZE - 2 * PAD;
// Average glyph width of a bold sans-serif, relative to the font size.
const GLYPH_WIDTH = 0.62;
const MAX_VALUE_SIZE = 64;
const MIN_VALUE_SIZE = 12;
const MAX_CAPTION_SIZE = 20;
const MIN_CAPTION_SIZE = 10;
const CAPTION_BAND = 34;

// Characters XML 1.0 forbids (controls except tab/LF/CR, and U+FFFE/U+FFFF) are dropped; lone
// surrogates become U+FFFD, since encodeURIComponent throws on them.
const XML_INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

export function sanitizeText(s: string): string {
  return s.replace(XML_INVALID, "").replace(LONE_SURROGATE, "\ufffd");
}

export function escapeXml(s: string): string {
  return sanitizeText(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fit(longest: number, max: number, min: number): number {
  if (longest <= 0) return max;
  const size = AVAILABLE_WIDTH / (longest * GLYPH_WIDTH);
  return Math.round(Math.max(min, Math.min(max, size)) * 10) / 10;
}

// Colors end up in attributes: keep only characters a CSS color needs.
function color(c: string, fallback: string): string {
  return /^[#\w(),.% -]+$/.test(c) ? c : fallback;
}

export function keySvg(face: KeyFace): string {
  const bg = color(face.background, "#000000");
  const fg = color(face.foreground, "#ffffff");
  const caption = sanitizeText(face.caption);
  const lines = sanitizeText(face.value).split("\n");
  const longest = Math.max(...lines.map((l) => [...l].length));

  const captionSize = fit([...caption].length, MAX_CAPTION_SIZE, MIN_CAPTION_SIZE);
  // The value is shrunk to the widest line and to the height left per line.
  const bodyHeight = SIZE - CAPTION_BAND - PAD;
  const heightCap = bodyHeight / (lines.length * 1.1);
  const valueSize = Math.min(fit(longest, MAX_VALUE_SIZE, MIN_VALUE_SIZE), Math.floor(heightCap));
  const lineHeight = valueSize * 1.1;
  const firstBaseline =
    CAPTION_BAND + (bodyHeight - lineHeight * lines.length) / 2 + valueSize * 0.82;

  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">`,
    `<rect width="${SIZE}" height="${SIZE}" fill="${bg}"/>`,
  ];
  if (caption !== "") {
    out.push(
      `<text class="caption" x="${SIZE / 2}" y="${PAD + captionSize * 0.9}" font-family="Arial, Helvetica, sans-serif" font-size="${captionSize}" fill="${fg}" fill-opacity="0.75" text-anchor="middle">${escapeXml(caption)}</text>`,
    );
  }
  lines.forEach((line, i) => {
    const y = Math.round((firstBaseline + i * lineHeight) * 10) / 10;
    out.push(
      `<text class="value" x="${SIZE / 2}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${valueSize}" font-weight="bold" fill="${fg}" text-anchor="middle">${escapeXml(line)}</text>`,
    );
  });
  out.push("</svg>");
  return out.join("");
}

export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf8,${encodeURIComponent(sanitizeText(svg))}`;
}
