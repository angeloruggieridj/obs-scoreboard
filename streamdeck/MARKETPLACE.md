# Elgato Marketplace listing — ScoreBoard Control

Text to paste into the Maker Console, English first, then Italian. The plugin itself is localized in
English only (Stream Deck has no Italian plugin language), but the listing can carry both texts.

## English

**Title:** ScoreBoard Control

**Summary:** Run a live sports scoreboard in OBS from your Stream Deck: clock, scores, fouls, periods, penalties.

**Description:**

Control the scoreboard of the free *ScoreBoard for OBS* plugin from your Stream Deck, with live
values on the keys.

- **Display** keys show anything: the clock, the score, the period, fouls, penalties, team names.
- **Clock** keys start, stop, reset and adjust the match clock, and turn green while it runs.
- **Counter** keys add or remove goals, shots and fouls and show the current number.
- **Match** keys change period, add and cancel penalties, set stoppage time, rename a team, end the
  match (with a two-press safety) and start a new one.

Write your own key labels with `{PLACEHOLDERS}` such as `{HOME_SCORE}` or `{CLOCK}`; an *Insert value*
menu and a live preview make it easy. If OBS is not reachable, the keys go blank instead of showing a
wrong value. Works for hockey, basketball, soccer, futsal, American football, lacrosse, rugby, handball,
water polo and more.

**Requirements:**

- Stream Deck 7.1 or newer.
- OBS Studio 30.0 or newer with the **ScoreBoard for OBS** plugin installed.
- **obs-websocket** enabled in OBS (Tools, WebSocket Server Settings); enter its host, port and password in
  the plugin's Connection section.

**Setup help link:** https://github.com/angeloruggieridj/obs-scoreboard/blob/main/docs/remote-control.md

## Italiano

**Titolo:** ScoreBoard Control

**Sommario:** Gestisci il tabellone di una partita in OBS dal tuo Stream Deck: cronometro, punteggi, falli, periodi, penalità.

**Descrizione:**

Controlla il tabellone del plugin gratuito *ScoreBoard for OBS* dal tuo Stream Deck, con i valori in
diretta sui tasti.

- I tasti **Display** mostrano qualsiasi valore: cronometro, punteggio, periodo, falli, penalità, nomi delle squadre.
- I tasti **Clock** avviano, fermano, azzerano e regolano il cronometro, e diventano verdi mentre scorre.
- I tasti **Counter** aggiungono o tolgono gol, tiri e falli e mostrano il numero attuale.
- I tasti **Match** cambiano periodo, aggiungono e annullano penalità, impostano il recupero, rinominano una
  squadra, chiudono la partita (con doppia pressione di sicurezza) e ne avviano una nuova.

Scrivi le etichette dei tasti con i segnaposto `{NOME}` come `{HOME_SCORE}` o `{CLOCK}`: un menu
*Insert value* e un'anteprima in tempo reale ti aiutano. Se OBS non è raggiungibile, i tasti restano vuoti
invece di mostrare un valore sbagliato. Funziona per hockey, basket, calcio, futsal, football americano,
lacrosse, rugby, pallamano, pallanuoto e altri sport.

**Requisiti:**

- Stream Deck 7.1 o successivo.
- OBS Studio 30.0 o successivo con il plugin **ScoreBoard for OBS** installato.
- **obs-websocket** attivo in OBS (Strumenti, Impostazioni server WebSocket); inserisci host, porta e password
  nella sezione Connection del plugin.

**Link di aiuto all'installazione:** https://github.com/angeloruggieridj/obs-scoreboard/blob/main/docs/remote-control.md

## Owner's checklist (not doable from the repository)

- [ ] Create or confirm the **Maker Console** account whose organization name is **"Angelo Ruggieri"**
      (it must match the manifest `Author`).
- [ ] Check that the name **"ScoreBoard Control"** is free on the Marketplace.
- [ ] Take the gallery screenshots at **1920×960** and the thumbnail on a **real Stream Deck**, with the
      keys showing live values from a running OBS.
- [ ] Download the `.streamDeckPlugin` from the GitHub release (built by CI, never from a local machine),
      upload it in the Maker Console, paste the listing text above, and **submit**.
- [ ] Be ready for Elgato to **ask for changes** after review, and answer them.
