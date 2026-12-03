// SPDX-License-Identifier: GPL-2.0-or-later
// Shared logic of the property inspectors of the configurable keys (display, clock, counter, match):
// the token menu, the live preview and the show/hide of the fields an operation needs.

// Mirror of TOKENS in src/tokens.ts; src/manifest.test.ts fails when the two differ.
const TOKENS = [
  "CLOCK", "PERIOD", "HOME_NAME", "AWAY_NAME", "HOME_SCORE", "AWAY_SCORE", "HOME_SHOTS", "AWAY_SHOTS",
  "HOME_FOULS", "AWAY_FOULS", "HOME_FOULS2", "AWAY_FOULS2",
  "HOME_PENALTY1_PLAYER", "HOME_PENALTY1_TIME", "HOME_PENALTY1_LABEL",
  "HOME_PENALTY2_PLAYER", "HOME_PENALTY2_TIME", "HOME_PENALTY2_LABEL",
  "AWAY_PENALTY1_PLAYER", "AWAY_PENALTY1_TIME", "AWAY_PENALTY1_LABEL",
  "AWAY_PENALTY2_PLAYER", "AWAY_PENALTY2_TIME", "AWAY_PENALTY2_LABEL",
  "STRENGTH", "STOPPAGE", "STOPPAGE_ANNOUNCED", "PLAYTIME",
];

// Operations offered by the Match and Clock inspectors (each is a command() id in src/settings.ts).
const MATCH_OPS = [
  "period-next", "period-prev", "penalty-add", "penalty-edit", "penalty-cancel",
  "penalty-cancel-active", "stoppage-set", "stoppage-add", "set-team-name", "end-match", "new-match",
];
const CLOCK_OPS = ["toggle", "start", "stop", "reset", "adjust", "set"];

// Sample values of the preview, by vendor field key.
const SAMPLE = {
  "clock": "12:34", "period": "2", "home.name": "HOME", "away.name": "AWAY",
  "home.score": "3", "away.score": "1", "home.shots": "14", "away.shots": "9",
  "home.fouls": "4", "away.fouls": "2", "home.fouls2": "0", "away.fouls2": "1",
  "home.penalty1.player": "7", "home.penalty1.time": "1:20", "home.penalty1.label": "7 1:20",
  "home.penalty2.player": "", "home.penalty2.time": "", "home.penalty2.label": "",
  "away.penalty1.player": "", "away.penalty1.time": "", "away.penalty1.label": "",
  "away.penalty2.player": "", "away.penalty2.time": "", "away.penalty2.label": "",
  "strength": "5-4", "stoppage": "+2:10", "stoppage.announced": "+3", "playtime": "32:10",
};

// Same rule as renderTemplate in src/tokens.ts: typed \n is a line break, tokens are case-insensitive,
// an unknown token stays as typed, a known token without a value renders empty.
function render(template, values) {
  return String(template)
    .replace(/\\n/g, "\n")
    .replace(/\{([A-Za-z0-9_]+)\}/g, (whole, name) => {
      const up = name.toUpperCase();
      if (!TOKENS.includes(up)) return whole;
      const key = Object.keys(values).find((k) => k.toUpperCase().replace(/\./g, "_") === up);
      return key === undefined ? "" : values[key];
    });
}

// Elements carry data-ops="a b"; they are visible only while the chosen op is listed.
function applyOp(root, op) {
  for (const el of root.querySelectorAll("[data-ops]")) {
    el.hidden = !el.getAttribute("data-ops").split(/\s+/).includes(op);
  }
}

// sdpi-select keeps its <select> in a shadow root; which event it announces a choice with is not documented,
// so react to all of them. The value is read and cleared first: the reset and any duplicate event see "" and do nothing.
function bindInsertMenu(menu, onInsert) {
  for (const ev of ["valuechange", "change", "input"]) {
    menu.addEventListener(ev, () => {
      const token = menu.value;
      if (!token) return;
      menu.value = "";
      onInsert(token);
    });
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { bindInsertMenu, TOKENS, MATCH_OPS, CLOCK_OPS, SAMPLE, render, applyOp };
}

if (typeof document !== "undefined") {
  const field = () => document.querySelector("sdpi-textfield[setting=text]");
  // The caret is read from the input inside sdpi-textfield. If its shadow root is closed (or the input
  // is not found) the caret is unknown and a token is appended at the end of the text.
  const inner = () => {
    const f = field();
    return f && f.shadowRoot ? f.shadowRoot.querySelector("input,textarea") : null;
  };
  let cursor = null;
  let settings = {}; // last settings received from Stream Deck

  const updatePreview = () => {
    const f = field();
    const box = document.getElementById("preview");
    if (!f || !box) return;
    const typed = f.value || "";
    box.textContent = typed === "" ? "(default text of this key)" : render(typed, SAMPLE);
  };

  const remember = () => {
    const i = inner();
    if (i && typeof i.selectionStart === "number") cursor = i.selectionStart;
  };

  // Persist through the documented client (sdpi-components "Stream Deck client": getSettings/setSettings)
  // rather than relying on synthetic events on the component; the field is also updated for display.
  const insert = async (token) => {
    const f = field();
    if (!f) return;
    const text = f.value || "";
    const at = cursor === null || cursor > text.length ? text.length : cursor;
    const piece = "{" + token + "}";
    const next = text.slice(0, at) + piece + text.slice(at);
    cursor = at + piece.length;
    f.value = next;
    const client = window.SDPIComponents && window.SDPIComponents.streamDeckClient;
    if (client) {
      const current = (await client.getSettings()).settings || {};
      settings = Object.assign({}, current, { text: next });
      client.setSettings(settings); // setSettings replaces the whole object, hence the merge
    }
    updatePreview();
  };

  const opValue = () => {
    if (typeof settings.op === "string" && settings.op) return settings.op;
    const s = document.querySelector("sdpi-select[setting=op]");
    return s ? s.value || s.getAttribute("default") || "" : "";
  };

  const refresh = () => { updatePreview(); applyOp(document, opValue()); };

  window.addEventListener("DOMContentLoaded", () => {
    const menu = document.getElementById("insert");
    if (menu) {
      for (const t of TOKENS) {
        const o = document.createElement("option");
        o.value = t;
        o.textContent = "{" + t + "}";
        menu.appendChild(o);
      }
      menu.addEventListener("mousedown", remember);
      menu.addEventListener("focus", remember);
      // No setting attribute: the chosen token is never saved as a setting.
      bindInsertMenu(menu, insert);
    }
    const f = field();
    if (f) {
      for (const ev of ["input", "keyup", "click", "blur"]) f.addEventListener(ev, remember);
    }
    // User edits (events cross the shadow boundary, so capture them on the document).
    document.addEventListener("change", () => setTimeout(() => { settings = {}; refresh(); }, 0), true);
    document.addEventListener("input", () => setTimeout(updatePreview, 0), true);
    // Settings arriving from Stream Deck (documented event of the Stream Deck client).
    const client = window.SDPIComponents && window.SDPIComponents.streamDeckClient;
    if (client) {
      client.didReceiveSettings.subscribe((ev) => {
        settings = (ev && ev.payload && ev.payload.settings) || {};
        setTimeout(refresh, 0);
      });
    }
    refresh();
  });
}
