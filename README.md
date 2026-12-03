<div align="center">

# 🏒 ScoreBoard for OBS

**Scoreboard for OBS Studio that writes straight into your Text sources, the moment a value changes.**
**Tabellone per OBS Studio che scrive direttamente nelle tue sorgenti Text, nel momento in cui un valore cambia.**

[Website](https://angeloruggieridj.github.io/obs-scoreboard/) · [English](#english) · [Italiano](#italiano)

[![Latest release](https://img.shields.io/github/v/release/angeloruggieridj/obs-scoreboard?include_prereleases&sort=semver&label=release)](https://github.com/angeloruggieridj/obs-scoreboard/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/angeloruggieridj/obs-scoreboard/total?label=downloads)](https://github.com/angeloruggieridj/obs-scoreboard/releases)
[![License: GPL v2+](https://img.shields.io/badge/license-GPL--2.0--or--later-blue)](LICENSE)
![OBS Studio](https://img.shields.io/badge/OBS%20Studio-30.0%2B-302e31?logo=obsstudio)
![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)

[![Build](https://github.com/angeloruggieridj/obs-scoreboard/actions/workflows/push.yaml/badge.svg)](https://github.com/angeloruggieridj/obs-scoreboard/actions/workflows/push.yaml)
[![Core tests](https://github.com/angeloruggieridj/obs-scoreboard/actions/workflows/core-tests.yaml/badge.svg)](https://github.com/angeloruggieridj/obs-scoreboard/actions/workflows/core-tests.yaml)
[![Selftest](https://github.com/angeloruggieridj/obs-scoreboard/actions/workflows/selftest.yaml/badge.svg)](https://github.com/angeloruggieridj/obs-scoreboard/actions/workflows/selftest.yaml)
[![Integrations](https://github.com/angeloruggieridj/obs-scoreboard/actions/workflows/integrations.yaml/badge.svg)](https://github.com/angeloruggieridj/obs-scoreboard/actions/workflows/integrations.yaml)

<table>
  <tr>
    <td align="center"><img src="docs/images/dock-hockey.png" width="324" alt="The ScoreBoard dock in OBS Studio: ice hockey, dark theme"><br><sub>Ice hockey, OBS dark theme</sub></td>
    <td align="center"><img src="docs/images/dock-soccer-light.png" width="324" alt="The ScoreBoard dock in OBS Studio: soccer, light theme"><br><sub>Soccer, OBS light theme</sub></td>
    <td align="center"><img src="docs/images/dock-custom.png" width="324" alt="The dock with custom team colors, a progress border and a clock that turns red"><br><sub>Optional looks: team colors, progress border, clock color</sub></td>
  </tr>
</table>

</div>

## English

**Contents:** [Why](#why) · [Features](#features) · [Sports](#sports) · [Install](#install) · [Getting started](#getting-started) · [Remote control](#remote-control) · [Files and chapters](#files-and-youtube-chapters) · [Build](#build-from-source) · [License](#license)

### Why

OBS reads Text-source files once a second and compares timestamps with one-second precision, so two updates in the same
second lose one (the clock jumps `19:29 → 19:27`). ScoreBoard for OBS sets the source text through the OBS API instead,
so every change shows on the next frame. Your font, colors and position stay yours.

### Features

| | |
|---|---|
| **Direct updates** | 28 values (clock, period, names, scores, shots, fouls, penalties, strength, play time…), one Text source each; written only when the text changes. Links survive renames, scene changes, restarts and scene collections. |
| **Clock** | Tenths of a second, up or down; ±1 min / ±1 s arrows capped to the period; two-digit minutes; stoppage time. |
| **Period names** | The period number plus a suffix you choose (*Match settings → Texts → Period names*): `T` shows 1T, 2T; a second suffix names the overtimes (`TS` shows 1TS, 2TS). |
| **Sports** | 14 editable presets: ice hockey, basketball, soccer, futsal, American football, lacrosse, rugby union and sevens, field hockey, water polo, handball, rink hockey, floorball, generic. |
| **Penalties** | Up to 8 per team, 2 running; compound (2+2); edit or cancel each one; strength text (`5-4`). |
| **Dock** | Compact, no scrolling, follows the OBS theme; sport, links and settings in a footer; optional team colors, period-progress border and clock color; match autosaved and resumable. |
| **Hotkeys** | 40, stored in the scene collection. |
| **Remote control** | obs-websocket vendor, Stream Deck plugin, Bitfocus Companion module, web page for watching or commanding from a browser. |
| **Extras** | Optional `.txt` output, event log with YouTube chapters export, update check with the changelog of the new version. |

### Sports

14 presets, one per sport below. Every value is a default you can change in *Match settings*.

| Sport | Periods | Clock | Overtime | Extras and timed penalties |
|---|---|---|---|---|
| Ice hockey | 3 × 20:00 | down | 1 × 5:00 | Shots; penalties 2', 5', 10', 2+2, 2+5, 2+10; strength |
| Basketball | 4 × 10:00 | down | 5:00, as many as needed | Team fouls per quarter; points +1 / +2 / +3 |
| Soccer | 2 × 45:00 | up | 2 × 15:00 | Yellow and red cards; strength from red cards |
| Futsal | 2 × 20:00 | down | 2 × 5:00 | Accumulated fouls, reset for the 2nd half |
| American football | 4 × 15:00 | down | 1 × 10:00 | Flags; points +6 / +1 / +2 / +3 |
| Lacrosse | 4 × 15:00 | down | 4:00, as many as needed | Shots; penalties 30", 1', 2', 3'; strength |
| Rugby union | 2 × 40:00 | up | 2 × 10:00 | Points +5 / +2 / +3; penalties 10', 20'; strength |
| Rugby sevens | 2 × 7:00 | up | 5:00, as many as needed | Points +5 / +2 / +3; penalty 2'; strength |
| Field hockey | 4 × 15:00 | down | none | Penalties 2', 5', 10'; strength |
| Water polo | 4 × 8:00 | down | none | Shots; exclusion 20"; strength |
| Handball | 2 × 30:00 | up | 2 × 5:00 | Penalty 2'; strength |
| Rink hockey | 2 × 25:00 | down | 2 × 5:00 | Team fouls; penalties 2', 4'; strength |
| Floorball | 3 × 20:00 | down | 1 × 10:00 | Shots; penalties 2', 5', 10', 2+2, 2+10; strength |
| Generic | 1 open segment | up | none | A plain clock and score for any other sport |

### Install

Requires **OBS Studio 30.0+** (tested versions: [obs-compat.json](obs-compat.json)). Get the package from the
[releases page](https://github.com/angeloruggieridj/obs-scoreboard/releases):

| System | Package |
|---|---|
| Windows | `…-windows-x64-setup.exe`, or the `.zip` for portable OBS |
| macOS | `…-macos-universal.pkg` (unsigned: right-click → *Open* the first time) |
| Linux (Ubuntu 24.04) | `.deb` |

Close OBS, install, enable **Docks → ScoreBoard**; the first launch asks for your sport. Releases include SHA-256
checksums and a build attestation: `gh attestation verify <file> --repo angeloruggieridj/obs-scoreboard`.

### Getting started

1. Add a **Text** source for the clock, or create it from the gear icon of the dock: **⚙ → Source links → +**.
2. In *Source links…*, pick it for **Clock** (repeat for any other value).
3. Press **Start**.

### Remote control

| Client | Notes |
|---|---|
| obs-websocket | Vendor `obs-scoreboard`: 20 requests, 4 events; optional at run time. [docs/remote-control.md](docs/remote-control.md) |
| Stream Deck | One action per command, live key feedback. [streamdeck/](streamdeck/) |
| Bitfocus Companion | Actions, feedbacks, variables, presets. [companion/](companion/) |
| Web page | Watch or command from a phone, tablet or another computer on the same network. See below. |

Enable the server under **Tools → WebSocket Server Settings**. The Stream Deck plugin stores the password in plain text.

#### Web page

<table>
  <tr>
    <td align="center"><img src="docs/images/remote-mobile-control.png" width="260" alt="The remote page on a phone with the control link"><br><sub>Control link</sub></td>
    <td align="center"><img src="docs/images/remote-mobile-view.png" width="260" alt="The remote page on a phone with the view link, custom colors"><br><sub>View link, custom colors</sub></td>
  </tr>
</table>

Off by default. Turn it on in **⚙ → Remote**: *View only* gives one link that can only watch; *View and control* adds a second link that also runs the clock, scores, periods and penalty cancellations. Open a link in any browser on your network, or copy it to a phone. The page looks like the dock (same colors, same arrangement of the buttons, the progress border and the clock color you chose). The keys of the two links are random, or you type your own (6–64 letters, digits, `-`, `_`). On a phone the page can vibrate when you press a button; a switch in its footer turns that on or off (Android; on iPhone it relies on an iOS trick and is not guaranteed). The connection is plain HTTP, so use it on a network you trust. A badge in the footer of the dock tells you when a device is connected. To reach it from outside your network (Tailscale, Cloudflare Tunnel, ngrok) see [docs/remote-control.md](docs/remote-control.md).

### Files and YouTube chapters

| Feature | Where | Behavior |
|---|---|---|
| File output | *Match settings → Output* | Off by default. One `.txt` per value in a folder you choose, rewritten only when its content changes. |
| Event log | Gear icon → *Match control → Event log…* | Lists events with times; exports YouTube chapters (`0:00 Title`) from stream start, recording start or game time, as text. |
| Start behavior | Gear icon → *Match control → When OBS starts* | *Start a new match* (default) or *Restore the previous match*: scores, period, fouls, penalties, events and the clock value come back with the clock stopped (it cannot count the time OBS was closed). Nothing saved by the last session means a new match. The *Resume previous match* button does the same on demand. |
| Update check | Gear icon → *Updates* | *Check for updates now* asks GitHub on demand; *Check for updates at start* does it once per start. When a newer release exists, the page shows its changelog and the dock shows an "Update" button. Sends only the plugin version; notifies, never installs. |

### Look

<img src="docs/images/settings-look.png" width="520" alt="Settings window, Look page: colors, period progress and clock color">

| Feature | Where | Behavior |
|---|---|---|
| Sport | Dock header | The sport of the match is always shown at the top left. |
| Team colors | *Match settings → Look* | Accent color of each team card; "Default" restores blue and orange. |
| Period progress | *Match settings → Look → Period progress* | The border of the clock frame shrinks with the time left (or fills with the time played). On by default; color and mode are yours, or turn it off. |
| Clock color | *Match settings → Look → Clock digits* | Off by default. One color, or up to four steps by time left (for example amber at 1:00, red at 0:30), optionally blended. |

### Build from source

CMake, C++17, Qt 6 and the OBS 30.0+ development files. See [CONTRIBUTING.md](CONTRIBUTING.md) for details.

```bash
cmake -S tests -B build_tests && cmake --build build_tests --config Debug    # core tests (no OBS, no Qt)
ctest --test-dir build_tests -C Debug --output-on-failure
cmake --preset windows-x64 && cmake --build --preset windows-x64             # plugin (also: macos, ubuntu-x86_64)
```

[CHANGELOG](CHANGELOG.md) · [Issues](https://github.com/angeloruggieridj/obs-scoreboard/issues) · [Security](SECURITY.md)

### License

GPL-2.0-or-later ([LICENSE](LICENSE)). Companion module: MIT. Clock font [DSEG7](third_party/dseg/DSEG-LICENSE.txt): SIL OFL 1.1.

---

## Italiano

**Indice:** [Perché](#perché) · [Funzionalità](#funzionalità) · [Sport](#sport) · [Installazione](#installazione) · [Primi passi](#primi-passi) · [Controllo remoto](#controllo-remoto) · [File e capitoli](#file-e-capitoli-youtube) · [Compilazione](#compilare-dai-sorgenti) · [Licenza](#licenza)

### Perché

OBS legge i file delle sorgenti Text una volta al secondo e confronta le date con precisione al secondo: due aggiornamenti
nello stesso secondo ne perdono uno (il cronometro salta da `19:29` a `19:27`). ScoreBoard for OBS imposta invece il testo
della sorgente tramite le API di OBS, così ogni cambio compare al fotogramma successivo. Font, colori e posizione restano i tuoi.

### Funzionalità

| | |
|---|---|
| **Aggiornamento diretto** | 28 valori (cronometro, periodo, nomi, punteggi, tiri, falli, penalità, inferiorità, tempo di gioco…), una sorgente Text ciascuno; scrittura solo se il testo cambia. I collegamenti reggono a rinomine, cambi scena, riavvii e collezioni di scene. |
| **Cronometro** | Decimi di secondo, avanti o indietro; frecce ±1 min / ±1 s limitate al periodo; minuti a due cifre; recupero. |
| **Nomi dei periodi** | Il numero del periodo più un suffisso a scelta (*Impostazioni partita → Testi → Nomi dei periodi*): `T` mostra 1T, 2T; un secondo suffisso nomina i supplementari (`TS` mostra 1TS, 2TS). |
| **Sport** | 14 preset modificabili: hockey su ghiaccio, basket, calcio, futsal, football americano, lacrosse, rugby a 15 e a 7, hockey su prato, pallanuoto, pallamano, hockey su pista, floorball, generico. |
| **Penalità** | Fino a 8 per squadra, 2 in corso; composte (2+2); modifica o annulla ciascuna; testo di inferiorità (`5-4`). |
| **Pannello** | Compatto, senza scorrimento, segue il tema di OBS; sport, collegamenti e impostazioni in un piè di pagina; colori di squadra, bordo di avanzamento e colore del cronometro facoltativi; partita salvata in automatico e riprendibile. |
| **Hotkey** | 40, salvate nella collezione di scene. |
| **Controllo remoto** | Vendor obs-websocket, plugin Stream Deck, modulo Bitfocus Companion, pagina web per guardare o comandare da un browser. |
| **Extra** | Output `.txt` facoltativo, registro eventi con esportazione dei capitoli YouTube, controllo degli aggiornamenti con il changelog della nuova versione. |

### Sport

14 preset, uno per ogni sport qui sotto. Ogni valore è un'impostazione di partenza che puoi cambiare in *Impostazioni partita*.

| Sport | Periodi | Cronometro | Supplementari | Extra e penalità a tempo |
|---|---|---|---|---|
| Hockey su ghiaccio | 3 × 20:00 | indietro | 1 × 5:00 | Tiri; penalità 2', 5', 10', 2+2, 2+5, 2+10; inferiorità |
| Basket | 4 × 10:00 | indietro | 5:00, quanti servono | Falli di squadra per quarto; punti +1 / +2 / +3 |
| Calcio | 2 × 45:00 | avanti | 2 × 15:00 | Cartellini gialli e rossi; inferiorità dai rossi |
| Futsal | 2 × 20:00 | indietro | 2 × 5:00 | Falli accumulati, azzerati nel 2° tempo |
| Football americano | 4 × 15:00 | indietro | 1 × 10:00 | Flag; punti +6 / +1 / +2 / +3 |
| Lacrosse | 4 × 15:00 | indietro | 4:00, quanti servono | Tiri; penalità 30", 1', 2', 3'; inferiorità |
| Rugby a 15 | 2 × 40:00 | avanti | 2 × 10:00 | Punti +5 / +2 / +3; penalità 10', 20'; inferiorità |
| Rugby a 7 | 2 × 7:00 | avanti | 5:00, quanti servono | Punti +5 / +2 / +3; penalità 2'; inferiorità |
| Hockey su prato | 4 × 15:00 | indietro | nessuno | Penalità 2', 5', 10'; inferiorità |
| Pallanuoto | 4 × 8:00 | indietro | nessuno | Tiri; espulsione 20"; inferiorità |
| Pallamano | 2 × 30:00 | avanti | 2 × 5:00 | Penalità 2'; inferiorità |
| Hockey su pista | 2 × 25:00 | indietro | 2 × 5:00 | Falli di squadra; penalità 2', 4'; inferiorità |
| Floorball | 3 × 20:00 | indietro | 1 × 10:00 | Tiri; penalità 2', 5', 10', 2+2, 2+10; inferiorità |
| Generico | 1 segmento aperto | avanti | nessuno | Cronometro e punteggio semplici per qualsiasi altro sport |

### Installazione

Richiede **OBS Studio 30.0+** (versioni provate: [obs-compat.json](obs-compat.json)). Scarica il pacchetto dalla
[pagina delle release](https://github.com/angeloruggieridj/obs-scoreboard/releases):

| Sistema | Pacchetto |
|---|---|
| Windows | `…-windows-x64-setup.exe`, oppure lo `.zip` per OBS portatile |
| macOS | `…-macos-universal.pkg` (non firmato: la prima volta clic destro → *Apri*) |
| Linux (Ubuntu 24.04) | `.deb` |

Chiudi OBS, installa e attiva **Pannelli → ScoreBoard**; al primo avvio sceglierai lo sport. Le release includono i checksum
SHA-256 e un'attestazione della build: `gh attestation verify <file> --repo angeloruggieridj/obs-scoreboard`.

### Primi passi

1. Aggiungi una sorgente **Text** per il cronometro, oppure creala dall'ingranaggio del pannello: **⚙ → Collegamenti → +**.
2. In *Collegamenti sorgenti…* scegli quella sorgente per il **Cronometro** (e per gli altri valori che vuoi mostrare).
3. Premi **Avvia**.

### Controllo remoto

| Client | Note |
|---|---|
| obs-websocket | Vendor `obs-scoreboard`: 20 richieste, 4 eventi; facoltativo a runtime. [docs/remote-control.md](docs/remote-control.md) |
| Stream Deck | Un'azione per comando, feedback in tempo reale sui tasti. [streamdeck/](streamdeck/) |
| Bitfocus Companion | Azioni, feedback, variabili, preset. [companion/](companion/) |
| Pagina web | Guarda o comanda da smartphone, tablet o un altro computer sulla stessa rete. Vedi sotto. |

Attiva il server da **Strumenti → Impostazioni server WebSocket**. Il plugin Stream Deck salva la password in chiaro.

#### Pagina web

<table>
  <tr>
    <td align="center"><img src="docs/images/remote-mobile-control.png" width="260" alt="La pagina remota su smartphone con il link di controllo"><br><sub>Link di controllo</sub></td>
    <td align="center"><img src="docs/images/remote-mobile-view.png" width="260" alt="La pagina remota su smartphone con il link di visione, colori personalizzati"><br><sub>Link di visione, colori personalizzati</sub></td>
  </tr>
</table>

Spenta di default. Si attiva da **⚙ → Remoto**: *Solo visione* dà un link che può solo guardare; *Visione e controllo* aggiunge un secondo link che comanda anche cronometro, punteggi, periodi e annullamento delle penalità. Apri il link in un browser sulla tua rete, oppure copialo sul telefono. La pagina ha l'aspetto del pannello (stessi colori, stessa disposizione dei tasti, bordo di avanzamento e colore del cronometro che hai scelto). Le chiavi dei due link sono casuali oppure le scrivi tu (da 6 a 64 lettere, cifre, `-`, `_`). Sul telefono la pagina può vibrare alla pressione dei tasti; un interruttore nel piè di pagina lo attiva o disattiva (Android; su iPhone si basa su un trucco di iOS e non è garantita). La connessione è HTTP semplice: usala su una rete di cui ti fidi. Un badge nel piè di pagina del pannello indica quando un dispositivo è collegato. Per raggiungerla da fuori rete (Tailscale, Cloudflare Tunnel, ngrok) vedi [docs/remote-control.md](docs/remote-control.md).

### File e capitoli YouTube

| Funzione | Dove | Comportamento |
|---|---|---|
| Output su file | *Impostazioni partita → Output* | Spento di default. Un `.txt` per valore nella cartella scelta, riscritto solo se il contenuto cambia. |
| Registro eventi | Ingranaggio → *Gestione partita → Registro eventi…* | Elenca gli eventi con l'orario; esporta i capitoli YouTube (`0:00 Titolo`) da inizio diretta, inizio registrazione o tempo di gioco, come testo. |
| Avvio di OBS | Ingranaggio → *Gestione partita → All'avvio di OBS* | *Avvia una nuova partita* (predefinito) oppure *Ripristina la partita precedente*: punteggi, periodo, falli, penalità, eventi e valore del cronometro tornano con il cronometro fermo (non può contare il tempo in cui OBS era chiuso). Se la sessione precedente non ha salvato nulla parte una nuova partita. Il pulsante *Riprendi partita precedente* fa lo stesso a richiesta. |
| Controllo aggiornamenti | Ingranaggio → *Aggiornamenti* | *Controlla aggiornamenti ora* interroga GitHub su richiesta; *Controlla gli aggiornamenti all'avvio* lo fa una volta per avvio. Se esiste una versione più nuova la pagina mostra il changelog e il pannello un pulsante "Aggiorna". Invia solo la versione del plugin; avvisa, non installa. |

### Aspetto

<img src="docs/images/settings-look.png" width="520" alt="Finestra impostazioni, pagina Aspetto: colori, avanzamento del periodo e colore del cronometro">

| Funzione | Dove | Comportamento |
|---|---|---|
| Sport | Intestazione del pannello | Lo sport della partita è sempre visibile in alto a sinistra. |
| Colori squadra | *Impostazioni partita → Aspetto* | Colore d'accento della scheda di ogni squadra; "Predefinito" ripristina blu e arancione. |
| Avanzamento del periodo | *Impostazioni partita → Aspetto → Avanzamento del periodo* | Il bordo del riquadro del cronometro si accorcia col tempo rimanente (o si riempie col tempo giocato). Attivo di default; colore e modalità a scelta, oppure spento. |
| Colore del cronometro | *Impostazioni partita → Aspetto → Cifre del cronometro* | Spento di default. Un solo colore, oppure fino a quattro passaggi in base al tempo rimanente (ad esempio ambra a 1:00, rosso a 0:30), anche sfumati. |

### Compilare dai sorgenti

CMake, C++17, Qt 6 e i file di sviluppo di OBS 30.0+. Dettagli in [CONTRIBUTING.md](CONTRIBUTING.md).

```bash
cmake -S tests -B build_tests && cmake --build build_tests --config Debug    # test del core (senza OBS né Qt)
ctest --test-dir build_tests -C Debug --output-on-failure
cmake --preset windows-x64 && cmake --build --preset windows-x64             # plugin (anche: macos, ubuntu-x86_64)
```

[CHANGELOG](CHANGELOG.md) · [Issue](https://github.com/angeloruggieridj/obs-scoreboard/issues) · [Sicurezza](SECURITY.md)

### Licenza

GPL-2.0-or-later ([LICENSE](LICENSE)). Modulo Companion: MIT. Font del cronometro [DSEG7](third_party/dseg/DSEG-LICENSE.txt): SIL OFL 1.1.
