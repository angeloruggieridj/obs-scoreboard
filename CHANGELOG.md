# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.0] - 2026-12-03

Stream Deck keys you set up yourself, with live values, and the option to pick the match up where OBS left it.

### Added

- **Restore the previous match at start (option).** *Settings → Match control → When OBS starts* lets you choose between starting a new match (default) and restoring the match of the previous session: scores, period, fouls, penalties, events and the clock value come back with the clock stopped, since it cannot count the time OBS was closed. A session that saved nothing, or an unreadable file, starts a new match.
- **Stream Deck: configurable keys with live values.** Four actions under *ScoreBoard Control* (Display, Clock Key, Counter, Match Key) draw the live clock, score, period, fouls or penalties on the key and run the matching command.
- **Display-only keys**: the Display action shows values and does nothing when pressed.
- **`{TOKEN}` placeholders** in the key text (`{CLOCK}`, `{HOME_SCORE}`, `{AWAY_PENALTY1_TIME}`, ...), with an *Insert value* menu and a live preview; a `+1 HOME GOAL` key is a Counter with team home, stat score, delta +1.
- A key that ends the match needs a second press within 3 seconds; with OBS not connected every key goes blank instead of showing a wrong value.
- **Marketplace readiness**: store-ready manifest, icons and localization, `streamdeck validate` in CI, and the `.streamDeckPlugin` attached to each release with its SHA-256. The plugin version comes from the release tag. See [streamdeck/README.md](streamdeck/README.md).
- **Project website** at <https://angeloruggieridj.github.io/obs-scoreboard/> (English and Italian), published from `site/`.

### Fixed

- The remote web page now shows when OBS is not reachable (for example OBS was closed): a red banner appears at the top, the clock stops at the last known value instead of counting on, the page is dimmed and, with the control link, every button is disabled. Everything returns by itself when OBS answers again.
- The Stream Deck score key always showed the home score, whichever team it was set to.
- The Stream Deck shots and fouls keys showed nothing.
- Stream Deck keys (and every vendor client) now follow the clock starting and stopping: the Clock key no longer stays green after a pause until another value changes.

### Changed

- **Period labels are suffixes.** *Period suffix* and *Overtime suffix* (Match settings) are added after the period number: `T` shows 1T, 2T and `TS` shows 1TS, 2TS. An empty overtime suffix still shows OT, OT2. Label lists saved by earlier versions are converted to a suffix when every label is the number plus the same text (`1T, 2T` becomes `T`); otherwise the suffix is empty.
- Settings > Remote no longer shows the note about the link and the missing encryption at the bottom of the page.
- The 19 single-purpose Stream Deck actions are hidden from the action list but keep working, so existing profiles are not broken.

### Compatibility

OBS Studio 30.0 or newer, as before; also tested on OBS 33.0.0. The Stream Deck plugin needs Stream Deck 7.1 or newer.

## [1.1.0] - 2026-10-21

The dock and every window have a new look, the settings are in one window, and the scoreboard can be watched or commanded from a phone.

### Added

- **Remote web page** (⚙ → Remote), off by default: *View only* or *View and control* from a phone, tablet or another computer on the same network.
  - It looks like the dock: same colors, same arrangement of the buttons, the progress border around the clock, the clock color and the clock font. It follows the light and dark theme of the browser.
  - Two links (view, control) whose keys are random or typed by the user; a view link can never change anything.
  - It is told about every change at once (server-sent events), the clock runs in the page so the tenths of the last minute are smooth, and it answers in the language of OBS.
  - On a phone it can vibrate on every press (Android; on iPhone through an iOS trick that is not guaranteed); the viewer switches it on or off.
  - A badge in the footer of the dock shows how many remote devices have the page open, green while one of them can command.
  - Plain HTTP on your network. See [docs/remote-control.md](docs/remote-control.md), also for reaching it through Tailscale or a Cloudflare tunnel.
- **Check for updates now** (Settings → Updates). A newer release shows its changelog, taken from GitHub, and an "Update" button in the dock.
- **Optional looks** (Settings → Look): an accent color for each team card, a border around the clock that shrinks with the time left of the period (or fills with the time played; on by default), and a clock color, off by default, that is one color or up to four steps by time left (for example amber at 1:00, red at 0:30), optionally blended.
- The sport of the match is always shown in the dock.
- Penalty types in the add-penalty window are chips instead of a drop-down.
- *Settings → Look → Dock density*: Compact (as before) or Comfortable (taller buttons and fields).

### Changed

- A new look for the dock and every window: one button style with a single height, segmented `[ -1 | 2 | +1 ]` counters with a larger score button, the clock in a framed display, a card per team with its own accent color, icons drawn by the plugin instead of text glyphs, and a thin bar of the time left under each running penalty. Colors come from the OBS theme, so everything follows the dark and light themes; only start green, stop red and the score and foul colors stay fixed.
- The ⋮ menu is replaced by a gear icon that opens one settings window with a vertical list of pages: Match, Texts, Look, Output, Remote, Source links, Match control (new, resume, end, event log) and Updates. Fields keep the size of their content. The About window is gone: the version is on the Updates page.
- The sport, the source-link indicator, the remote badge and the settings button sit in a bordered footer at the bottom of the dock.
- Tooltips and descriptions are shorter, and the Italian ones are written in Italian rather than translated word for word.
- The goal, shots and fouls cells line up with their buttons and have the same width; the Stop button is no longer cut at the bottom; the Reset icon is drawn properly.
- The plugin now also uses Qt Network (shipped with OBS) for the remote page.

### Compatibility

OBS Studio 30.0 or newer, as in 1.0.0.

## [1.0.0] - 2026-10-19

First stable release.

### Added

- **Direct Text-source update**: 28 scoreboard values (clock, period, names, scores, shots, fouls, penalties, strength, play time…), each linkable to a Text source from the dock menu ("Source links…", with a one-click "create a new Text source"); a source is updated only when its text changes, and links survive renaming, scene changes, restarts and scene collections.
- **Precise clock**: tenths of a second, counting up or down from a monotonic time base; ±1 minute / ±1 second arrows with auto-repeat, capped to the period; two-digit minutes; stoppage time.
- **14 sports** with editable presets (periods, lengths, overtime, score buttons, labels); a first-launch window asks which sport you score.
- **Timed penalties**: add from the dock ("+"), edit and cancel per penalty, compound penalties, up to 8 per team with 2 running at once, and the strength text (`5-4`).
- **Compact dock**: clock with labelled time buttons in a digital font, period stepper, one column per team, shots/fouls rows only where the sport uses them, link indicator, no scrolling; custom score and foul colors.
- **Match settings** window (sport, team names, periods, lengths, direction, overtime, players, labels, formats, colors) and a match that is saved as you play and can be resumed after a restart.
- **40 OBS hotkeys**, stored in the scene collection.
- **Remote control**: an `obs-scoreboard` obs-websocket vendor (20 requests, 4 events), a native Stream Deck plugin and a Bitfocus Companion module (MIT).
- **Optional `.txt` output** (off by default, files rewritten only when changed) and an **event log** with **YouTube chapters** export.
- **Update check** (once per OBS start, notify-only, can be switched off) and a **Windows installer** tested for install, upgrade and uninstall in CI.
- Packages for Windows (`.exe`, `.zip`), macOS (`.pkg`) and Linux (`.deb`) with SHA-256 checksums and build provenance attestations.

### Compatibility

OBS Studio 30.0 or newer (see `obs-compat.json` for the versions actually run against).
