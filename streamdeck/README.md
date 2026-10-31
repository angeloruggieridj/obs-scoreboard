# ScoreBoard Control — Stream Deck plugin for ScoreBoard for OBS

Native [Elgato Stream Deck](https://www.elgato.com/stream-deck) plugin for **ScoreBoard for OBS**.
It controls the scoreboard of the OBS plugin — clock, period, scores, stats, penalties and stoppage —
from your Stream Deck, and shows live values (clock, score, period, fouls, penalties, ...) on the keys.

The plugin talks to OBS **only through obs-websocket** (the `obs-scoreboard` vendor protocol exposed
by the OBS plugin); it never uses a second, private protocol. The wire protocol is documented in
[`docs/remote-control.md`](../docs/remote-control.md).

## Requirements

- **Stream Deck 7.1** or newer (the plugin uses SDK v3 and bundles a Node 24 runtime).
- **OBS Studio 30.0** or newer with the **ScoreBoard for OBS** plugin installed and **obs-websocket**
  enabled. The OBS plugin still loads and works without obs-websocket; the Stream Deck plugin then
  simply shows blank keys.

## Install

Download `obs-scoreboard-<version>-streamdeck.streamDeckPlugin` from the
[latest release](https://github.com/angeloruggieridj/obs-scoreboard/releases/latest) and double-click it:
Stream Deck installs it and the **ScoreBoard Control** category appears in the action list. The SHA-256
of the file is in the release notes.

The package is **not code-signed**; Stream Deck may warn about an unknown publisher.

To build it yourself:

```bash
cd streamdeck
npm ci
npm run build
npm run pack
```

`npm run pack` writes `com.angeloruggieri.obs-scoreboard.streamDeckPlugin` in this folder. To install an
already-built `.sdPlugin` folder manually, copy `com.angeloruggieri.obs-scoreboard.sdPlugin` into
`%APPDATA%\Elgato\StreamDeck\Plugins\` (Windows) or `~/Library/Application Support/com.elgato.StreamDeck/Plugins/`
(macOS), then restart Stream Deck.

## Enable obs-websocket in OBS

1. In OBS open **Tools → WebSocket Server Settings**.
2. Tick **Enable WebSocket server**. The default port is **4455**.
3. If **Enable Authentication** is on, note the **password** (or set your own).

## Configure the connection

The host, port and password are **global settings** shared by every key, so you configure them once:

1. Drag any ScoreBoard Control action onto a key.
2. In the settings panel on the right, open the **Connection** section at the bottom.
3. Set **Host** (default `127.0.0.1`), **Port** (default `4455`) and **Password** (if obs-websocket
   authentication is on).

Changing a field reconnects the plugin immediately; no Stream Deck restart is needed.

> **Security note.** In line with the Stream Deck SDK, the obs-websocket **password is stored in plain
> text** in the plugin's global settings (a per-plugin JSON store managed by Stream Deck). Anyone with
> read access to your Stream Deck profile can read it. Prefer a dedicated obs-websocket password and,
> if possible, keep obs-websocket bound to the local machine.

## The four actions

Four configurable actions are listed under **ScoreBoard Control**. Each has a **Text** template, an
optional **Caption**, colors, and an **Insert value** menu with a live **Preview**.

| Action | Pressing it | Settings |
|---|---|---|
| **Display** | does nothing | Text, caption, colors. Default text `{CLOCK}`. |
| **Clock Key** | start/stop, start, stop, reset, adjust by minutes/seconds, or set the clock | Operation, minutes, seconds. Default text `{CLOCK}`; the key is green while the clock runs and neutral when stopped (both colors are configurable). |
| **Counter** | adds a delta (`+1` or `-1`) to a stat | Team, stat (score, shots, fouls, fouls2), delta. Default text: the value of that team and stat. |
| **Match Key** | next/previous period, add/edit/cancel a penalty, cancel the running penalty, set/add stoppage, set a team name, end the match, start a new match | Operation, plus only the fields that operation needs. Default text `{PERIOD}` for the period operations, empty otherwise. |

### Text templates and tokens

The Text of a key is a template: `{TOKEN}` is replaced by the live value (case-insensitive). Type `\n`
for a line break. With several lines, the **first line is a small caption** and the rest is the big
value; a single line is the value, under the *Caption* field. A value that is not known shows nothing
(never a made-up `0`); a token that does not exist stays as typed.

| Token | Value |
|---|---|
| `{CLOCK}` | match clock |
| `{PERIOD}` | period label |
| `{HOME_NAME}` `{AWAY_NAME}` | team names |
| `{HOME_SCORE}` `{AWAY_SCORE}` | scores |
| `{HOME_SHOTS}` `{AWAY_SHOTS}` | shots |
| `{HOME_FOULS}` `{AWAY_FOULS}` | first foul counter |
| `{HOME_FOULS2}` `{AWAY_FOULS2}` | second foul counter (for example red cards) |
| `{HOME_PENALTY1_PLAYER}` `{HOME_PENALTY1_TIME}` `{HOME_PENALTY1_LABEL}` | first running penalty of the home team: player, time left, combined label |
| `{HOME_PENALTY2_PLAYER}` `{HOME_PENALTY2_TIME}` `{HOME_PENALTY2_LABEL}` | second running penalty of the home team |
| `{AWAY_PENALTY1_...}` `{AWAY_PENALTY2_...}` | the same three for the away team |
| `{STRENGTH}` | numerical strength, for example `5-4` |
| `{STOPPAGE}` | stoppage time played |
| `{STOPPAGE_ANNOUNCED}` | announced stoppage time, for example `+3` |
| `{PLAYTIME}` | cumulative play time |

Each token is one of the 28 fields of the OBS plugin (`GetFields`), written in capitals with `.` as `_`.

### Recipes

- **Display-only key** (nothing happens on press): add a **Display** action and set Text to
  `HOME\n{HOME_SCORE}` for a small `HOME` caption over the live score, or to `{HOME_SCORE} - {AWAY_SCORE}`.
- **`+1 HOME GOAL` key**: add a **Counter**, set Team `home`, Stat `score`, Delta `+1` and leave Text
  empty. The key shows the home score and pressing it adds one. For a caption, set Caption to `HOME GOAL`.
- **Clock start/stop key**: add a **Clock Key** with Operation *Start / stop*.

### Ending a match

**End match** (a **Match Key** operation) needs a second press: the first press makes the key show
`PRESS AGAIN`, and the match ends only if you press the same key again within **3 seconds**. This
avoids ending a match by accident. Next/previous period and new match can instead answer
`confirmation` (for example while a match is live): the key shows an alert, then tick **Confirmed**
in that key's settings and press again.

### When OBS is not connected

If OBS is closed, obs-websocket is off or the password is wrong, **every key goes blank** (empty
value, neutral background) instead of showing a stale or invented value. There is no separate
"disconnected" indicator: blank is the signal. The plugin reconnects by itself and repaints every key
from the current state as soon as OBS answers.

### Legacy actions (hidden from the action list, still working)

The 19 single-purpose actions of the first release (Toggle Clock, Score, Stat, Next Period, ...) are
hidden from the action list but **still work**, so existing profiles keep their keys. Their titles now
show the right live value: the score key shows its own team's score (it always showed the home score)
and the stat keys show their stat (they showed nothing).

The old actions map one-to-one to a protocol command (UUID is `com.angeloruggieri.obs-scoreboard.<suffix>`).
Only the parameterised ones have settings: clock-adjust/clock-set take minutes and seconds, score/stat take
team/stat/delta, set-team-name takes team and name, penalty-add takes team, player and a penalty option,
penalty-edit/penalty-cancel take a penalty id, penalty-cancel-active takes team and slot, stoppage-set/add
take minutes, and new-match takes a sport and the Confirmed flag.

| UUID suffix | Request |
|---|---|
| `clock-toggle` / `clock-start` / `clock-stop` / `clock-reset` | `ClockToggle` / `ClockStart` / `ClockStop` / `ClockReset` |
| `clock-adjust` / `clock-set` | `ClockAdjust` / `ClockSet` |
| `period-next` / `period-prev` | `PeriodNext` / `PeriodPrev` |
| `score` | `AddStat` (`score`) |
| `stat` | `AddStat` (`shots`/`fouls`/`fouls2`) |
| `set-team-name` | `SetTeamName` |
| `penalty-add` / `penalty-edit` / `penalty-cancel` | `PenaltyAdd` / `PenaltyEdit` / `PenaltyCancel` |
| `penalty-cancel-active` | `PenaltyCancelActive` |
| `stoppage-set` / `stoppage-add` | `StoppageSet` (absolute minutes) / `StoppageAdd` (relative, signed) |
| `end-match` / `new-match` | `EndMatch` / `NewMatch` (`sport`, `confirmed`) |

## Language

Stream Deck does not offer Italian as a plugin language, so the names, tooltips and settings panel of
this plugin are in English (plus any other language Stream Deck supports for plugins, if a translation
is added). The OBS plugin and its dock remain available in Italian. The text on your keys is yours:
type it in any language.

## Development

```bash
npm ci          # install the pinned dependencies from the committed lockfile
npm test        # vitest (protocol, client, tokens, key rendering) and the version script's tests
npm run build   # rollup -> com.angeloruggieri.obs-scoreboard.sdPlugin/bin/plugin.js
npx streamdeck validate com.angeloruggieri.obs-scoreboard.sdPlugin --no-update-check
npm run pack    # package the .sdPlugin folder into a .streamDeckPlugin file
```

In a release, CI stamps the manifest `Version` from the release tag with
`node scripts/set-version.mjs <tag>` (`1.2.0` becomes `1.2.0.0`, the four-part form Stream Deck
requires); a local build keeps the version written in the manifest. The listing text for the Elgato
Marketplace is in [`MARKETPLACE.md`](MARKETPLACE.md).

The Node toolchain targets **Node 22** (Stream Deck itself bundles the Node 24 runtime declared in the
manifest).

## License

GPL-2.0-or-later. See the repository `LICENSE`.
