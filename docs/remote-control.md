# obs-scoreboard remote control (obs-websocket vendor)

This document is the user copy of the **normative** `obs-scoreboard` wire protocol; the README links here
instead of repeating it. The plugin exposes its scoreboard through [obs-websocket][obsws]
as a **vendor**, resolved at runtime; the plugin still loads and works when obs-websocket is absent
(no vendor is registered in that case).

[obsws]: https://github.com/obsproject/obs-websocket

**Vendor name:** `obs-scoreboard`.

## Transport

Every request goes through the obs-websocket `CallVendorRequest` request (OpCode 6,
`requestType: "CallVendorRequest"`):

```jsonc
// requestData of CallVendorRequest
{ "vendorName": "obs-scoreboard", "requestType": "<Name>", "requestData": <object> }
// responseData of CallVendorRequest
{ "vendorName": "obs-scoreboard", "requestType": "<Name>", "responseData": <envelope> }
```

Events arrive as `VendorEvent` (OpCode 5) and require the `EventSubscription::Vendors`
subscription (`1 << 9`):

```jsonc
{ "eventType": "VendorEvent", "eventIntent": 512,
  "eventData": { "vendorName": "obs-scoreboard", "eventType": "<EventName>", "eventData": <payload> } }
```

## Response envelope

Every response is one JSON object with a `result` field:

| `result` | Fields | Meaning |
|---|---|---|
| `ok` | `state?`, `fields?` | command applied (or `GetState`/`GetFields`) |
| `rejected` | `reason` | command refused by the engine (`CommandResult::reason`) |
| `confirmation` | `reason` | the command asks for confirmation: resend with `confirmed:true` |
| `error` | `error` | malformed request: a stable code (below) |

**Stable error codes:** `unknownRequest`, `badRequest`, `badField`, `unknownSport`, `notReady`.
Clients add one **client-side only** code, `transport`, when the call to the vendor does not get
through at all (obs-websocket answers 600 or throws); the plugin never produces it.

## Requests

There are **20** requests. Every request except `GetState`/`GetFields` produces a core `Command`
(for `NewMatch` the plugin builds a new match engine; `StoppageAdd` is the relative
`cmd::StoppageAdd` command).

| `<Name>` | `requestData` | Response beyond `result` |
|---|---|---|
| `ClockToggle` | `{}` | — |
| `ClockStart` | `{}` | — |
| `ClockStop` | `{}` | — |
| `ClockReset` | `{}` | — |
| `ClockAdjust` | `{"deltaTenths": int}` | — |
| `ClockSet` | `{"tenths": int}` | — |
| `PeriodNext` | `{"confirmed"?: bool}` (default `false`) | — |
| `PeriodPrev` | `{"confirmed"?: bool}` | — |
| `AddStat` | `{"team":"home"\|"away","stat":"score"\|"shots"\|"fouls"\|"fouls2","delta": int}` | — |
| `SetTeamName` | `{"team":"home"\|"away","name": string}` | — |
| `PenaltyAdd` | `{"team":"home"\|"away","player": string,"phases":[...]}` | — |
| `PenaltyEdit` | `{"id": int, "tenths": int}` | — |
| `PenaltyCancel` | `{"id": int}` | — |
| `PenaltyCancelActive` | `{"team":"home"\|"away","slot": int}` | — |
| `StoppageSet` | `{"minutes": int}` (absolute, ≥ 0) | — |
| `StoppageAdd` | `{"minutes": int}` (relative, signed) | — |
| `EndMatch` | `{}` | — |
| `NewMatch` | `{"sport": string, "confirmed"?: bool}` (id of one of the 14 presets; `confirmed` default `false`) | — |
| `GetState` | `{}` | `state` (object below) |
| `GetFields` | `{}` | `fields` (all 28 `fieldKey` keys) |

### `PenaltyAdd` rules

`phases` is an array with **at least one** phase (2+2 = two phases): each phase is
`{"tenths": int ≥ 0, "reducesStrength"?: bool}`; `reducesStrength` defaults to `true` when absent;
`tenths` is in tenths of a second and must be within `[0, 2^31-1]`. A penalty's `id`, `player` and
`time` are **read-only** and arrive **only** from `GetState` (events carry text, not ids); the valid
ids for `PenaltyEdit`/`PenaltyCancel` come from there.

## `GetState` → `state`

```jsonc
{
  "protocol": 1,
  "sport": "ice_hockey", "period": 1, "periodLabel": "1", "regulationPeriods": 3,
  "clock": "20:00", "clockTenths": 12000, "clockRunning": false, "clockDirection": "down",
  "homeName": "HOME", "awayName": "AWAY",
  "homeScore": 0, "awayScore": 0, "homeShots": 0, "awayShots": 0,
  "homeFouls": 0, "awayFouls": 0, "homeFouls2": 0, "awayFouls2": 0,
  "strength": "", "stoppage": "", "stoppageAnnounced": "", "stoppageAnnouncedMinutes": 0,
  "playTime": "00:00", "matchEnded": false,
  "penalties": {
    "home": [{"id": 1, "player": "24", "time": "2:00", "phase2": "", "queued": false}],
    "away": []
  }
}
```

`protocol` is the wire protocol version (integer, today `1`). `stoppageAnnounced` is the formatted
text (`"+3"` or `""`), `stoppageAnnouncedMinutes` its numeric value (≥ 0).

## `GetFields` → `fields`

An object with **all 28** keys of `sb::fieldKey(FieldId)` (`clock`, `period`, `home.name`, …,
`stoppage.announced`, `playtime`) and the current formatted texts.

## Events

| `<EventName>` | `eventData` |
|---|---|
| `StateChanged` | `{"changed": {"<fieldKey>": "<value>", …}, "clockRunning": bool, "matchEnded": bool}` — `changed` holds **only** the fields whose text changed; after `NewMatch`/`replaceMatch` it holds **all 28** fields (empty ones included). It is also emitted when the clock starts or stops, with an empty `changed` (`clockRunning` carries the new state) |
| `PeriodEnded` | `{"period": int, "label": "<period label>"}` |
| `MatchEnded` | `{"period": int, "label": "<period label>"}` |
| `ScoreChanged` | `{"team":"home"\|"away", "score": int, "homeScore": int, "awayScore": int}` |

## Semantics

Requests are applied **on the UI thread** and answer with the engine's `CommandResult`; a
`rejected` carries the existing `reason` key (`Reason.<key>`), which clients may translate or show
as is. `StoppageAdd` adds to the announced value and never goes below 0 (like the dock's
"+/- minutes" step). `StateChanged` is emitted after every field change (clock tick, command, new
match); `ScoreChanged` accompanies a score change; `PeriodEnded`/`MatchEnded` derive from the
engine's event log and are not repeated. A new match (`NewMatch`, resume, sport change) emits a
`StateChanged` with **all** fields and resets the event counters. If a match is in progress
(`sb::matchStarted(engine)`), `NewMatch` without `confirmed:true` answers
`{"result":"confirmation","reason":"match.inProgress"}` (like the dock dialog); clients resend with
`confirmed:true`.

**`notReady` is "unknown", not "rejected".** Every request is marshalled to the plugin's UI thread and
the waiting side gives up after a few seconds. If that thread does not answer in time (OBS is busy or
shutting down), the response is `{"result":"error","error":"notReady"}` even though the request may
still be **applied later** on the UI thread. A client must therefore not blindly retry a
non-idempotent command after `notReady`: the first copy could already have taken effect, and a retry
would apply it twice. (`GetState`/`GetFields` only read, so retrying those is harmless.)

**`ResumePrevious` is not exposed remotely** (deliberate deviation: resuming stays in the dock).

## Native clients

The native clients built on this protocol live in [`streamdeck/`](../streamdeck) (Elgato Stream
Deck plugin) and [`companion/`](../companion) (Bitfocus Companion module). Both talk to the plugin
through this vendor only; no extra protocol is added to the plugin.

## Stream Deck

The **ScoreBoard Control** plugin ([`streamdeck/`](../streamdeck), Stream Deck 7.1 or newer) uses only the
requests and events above.

1. In OBS open **Tools → WebSocket Server Settings**, tick **Enable WebSocket server** (default port `4455`)
   and, if authentication is on, note the password.
2. Install the `.streamDeckPlugin` from the release page and drag any **ScoreBoard Control** action onto a key.
3. In that action's **Connection** section enter the host (default `127.0.0.1`), port and password. They are
   shared by every key; a change reconnects at once.

Four actions are listed: **Display** (shows values, does nothing on press), **Clock Key**, **Counter** and
**Match Key**. Each key's text is a template whose `{TOKEN}` placeholders are the 28 `GetFields` keys in
capitals with `.` written as `_` (`clock` is `{CLOCK}`, `home.score` is `{HOME_SCORE}`, `away.penalty1.time` is
`{AWAY_PENALTY1_TIME}`). On every connect and reconnect the plugin reads `GetFields`/`GetState` once, then
follows `StateChanged`, `PeriodEnded`, `MatchEnded` and `ScoreChanged`; it never polls. When the connection is
lost every key goes blank until it is back.

`EndMatch` has no `confirmed` flag, so the *End match* key needs a second press within 3 seconds
(it shows `PRESS AGAIN`). `PeriodNext`/`PeriodPrev`/`NewMatch` can answer `confirmation`: the key shows an
alert and its *Confirmed* option must be ticked. The obs-websocket password is kept in the plugin's global
settings of Stream Deck, in plain text. More in [`streamdeck/README.md`](../streamdeck/README.md).

## Web page

Besides obs-websocket, the plugin can serve a page to a browser on the same network. It is **off by default**
(**⚙ → Remote**), listens on the chosen port (default `8765`) of every network interface, and speaks plain HTTP.

| Mode | Links | What a browser may do |
|---|---|---|
| Off | none | nothing (the port is closed) |
| View only | view link | read the match |
| View and control | view link, control link | read; with the control link also the commands below |

Each link carries its own key (`?k=...`): random (24 hex digits) or typed by the user (6–64 letters, digits, `-`, `_`; the two
must differ). A request without a valid key gets `401`; a view key that asks for a command gets `403`. Changing a key
(*Random*, or typing another) stops every link given out with the old one. The keys are stored in `settings.json`.

| Request | Access | Answer |
|---|---|---|
| `GET /` | view | the page (the language of OBS) |
| `GET /api/state` | view | the vendor `GetState` object plus `layout` (which counters the sport has, the score buttons), `look` (the colors, the progress border and the clock color of the dock), `clockModel` (what the page needs to run the clock between two answers, so the tenths of the last minute are smooth) and `control`; each penalty also carries `percent` |
| `GET /api/events` | view | a server-sent-events stream: the same object as `/api/state`, sent at once and again after every change (the page polls only every 3 s as a safety net; without `EventSource` it polls every 350 ms) |
| `GET /font` | view | the clock font of the dock (DSEG7 Classic Bold) |
| `POST /api/<Name>` | control | the vendor response envelope; `<Name>` is any request of the table above except `GetState` and `GetFields` |

If the page cannot reach OBS (OBS closed, network gone: the event stream fails and three polls in a row fail, about a second later; a host that vanishes silently, such as a pulled cable or a sleeping computer, is noticed after about 8 seconds), it shows a red banner "OBS is not reachable", freezes the clock at the last known value, dims the scoreboard and disables every control (no command is sent). It reconnects by itself, and as soon as a state arrives the banner goes away, the clock resyncs and the buttons return to what the match allows.

The commands go through the same code as the dock and obs-websocket, so a rejection (`rejected`, `confirmation`) is the same
envelope. On a phone the page can vibrate when a button is pressed (`navigator.vibrate` on Android; Safari on iPhone has no such call, so on iPhone every control is a label with a native switch laid over it: the finger lands on the switch, the system gives a haptic tick and the same tap runs the action. It is a trick Apple can change, so it is not guaranteed); the viewer switches it on or
off in the footer of the page, and the choice stays in that browser. Requests are limited to 16 KB, a request connection lives at most 8 seconds (an event stream stays open until the browser leaves or a key or the access changes), and at most 32 are open at once.

### Outside the local network

The server speaks plain HTTP and only on your network. To reach it from elsewhere without port forwarding, put a tunnel in front of port 8765 (or the one you chose); the link is then the tunnel's address plus `/?k=<key>`.

| Service | Free | Notes |
|---|---|---|
| Tailscale | Personal plan | The phone and the computer join one private network (app on both); the link is `http://<computer>.<tailnet>.ts.net:8765/`. Encrypted end to end, nothing is public, same latency as a direct connection. *Funnel* can make it public over HTTPS but has fixed bandwidth limits. |
| Cloudflare Tunnel | yes | A tunnel with a free account and your own domain gives an HTTPS link and supports the event stream. The no-account *quick tunnel* (`trycloudflare.com`) does **not** support server-sent events (the page then polls every 350 ms), changes its address on every start and has no uptime guarantee. |
| ngrok | yes, limited | HTTPS link with one automatic domain, 20,000 requests a month, and a warning page before the first visit from a browser. A polling page uses the monthly requests quickly. |

Everything that passes through a public tunnel can be read by the tunnel provider, so use a typed key you do not use elsewhere, and turn the page off when you do not need it.
