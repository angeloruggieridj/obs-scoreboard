// SPDX-License-Identifier: GPL-2.0-or-later
import streamDeck from "@elgato/streamdeck";

import {
	ClockAdjustAction,
	ClockResetAction,
	ClockSetAction,
	ClockStartAction,
	ClockStopAction,
	ClockToggleAction,
	type CommandAction,
	EndMatchAction,
	NewMatchAction,
	PenaltyAddAction,
	PenaltyCancelAction,
	PenaltyCancelActiveAction,
	PenaltyEditAction,
	PeriodNextAction,
	PeriodPrevAction,
	ScoreAction,
	SetTeamNameAction,
	StatAction,
	StoppageAddAction,
	StoppageSetAction,
} from "./actions";
import { FieldCache } from "./fields";
import { ClockKeyAction, CounterAction, DisplayAction, MatchAction } from "./keyActions";
import { RepaintLimiter } from "./limiter";
import { ObsVendorClient, type VendorConfig } from "./vendor";

// Host/port/password are written to the global settings by the property inspector (Task 7.2.6).
type ConnectionSettings = { host?: string; port?: string | number; password?: string };

const vendor = new ObsVendorClient();
const fields = new FieldCache(vendor, (message) => streamDeck.logger.warn(message));
fields.start();

// One instance per action id; the @action decorator on each class supplies its manifest UUID.
const actions: CommandAction[] = [
	new ClockToggleAction(vendor, fields),
	new ClockStartAction(vendor, fields),
	new ClockStopAction(vendor, fields),
	new ClockResetAction(vendor, fields),
	new ClockAdjustAction(vendor, fields),
	new ClockSetAction(vendor, fields),
	new PeriodNextAction(vendor, fields),
	new PeriodPrevAction(vendor, fields),
	new ScoreAction(vendor, fields),
	new StatAction(vendor, fields),
	new SetTeamNameAction(vendor, fields),
	new PenaltyAddAction(vendor, fields),
	new PenaltyEditAction(vendor, fields),
	new PenaltyCancelAction(vendor, fields),
	new PenaltyCancelActiveAction(vendor, fields),
	new StoppageSetAction(vendor, fields),
	new StoppageAddAction(vendor, fields),
	new EndMatchAction(vendor, fields),
	new NewMatchAction(vendor, fields),
];

for (const action of actions) streamDeck.actions.registerAction(action);

// The four live keys share one limiter (Elgato allows 10 repaints/s per key) and repaint
// themselves on fields.onChange (registered in each KeyController).
const limiter = new RepaintLimiter();
const logKey = (message: string): void => {
	streamDeck.logger.warn(message);
};
streamDeck.actions.registerAction(new DisplayAction(vendor, fields, limiter, logKey));
streamDeck.actions.registerAction(new ClockKeyAction(vendor, fields, limiter, logKey));
streamDeck.actions.registerAction(new CounterAction(vendor, fields, limiter, logKey));
streamDeck.actions.registerAction(new MatchAction(vendor, fields, limiter, logKey));

// The actions repaint themselves on fields.onChange (registered in CommandAction).

// The property inspector writes host/port/password to the global settings (Task 7.2.6); reconnect
// whenever they change, so the user does not have to restart Stream Deck.
streamDeck.settings.onDidReceiveGlobalSettings<ConnectionSettings>((ev) => {
	void reconnect(ev.settings);
});

void start();

async function start(): Promise<void> {
	try {
		await streamDeck.connect();
	} catch (err) {
		streamDeck.logger.error(`obs-scoreboard: Stream Deck connection failed: ${String(err)}`);
		return;
	}
	await reconnect(await streamDeck.settings.getGlobalSettings<ConnectionSettings>());
}

// Close any previous socket, then connect with the new settings. A failure is logged and swallowed:
// a missing or misconfigured obs-websocket must never crash the plugin.
async function reconnect(settings: ConnectionSettings): Promise<void> {
	try {
		await vendor.disconnect();
	} catch {
		// Nothing to close before the first connection.
	}
	try {
		await vendor.connect(toConfig(settings));
	} catch (err) {
		streamDeck.logger.error(`obs-scoreboard: obs-websocket connection failed: ${String(err)}`);
	}
}

function toConfig(settings: ConnectionSettings): VendorConfig {
	const port = Number(settings.port ?? 4455);
	return {
		host: settings.host || "127.0.0.1",
		port: Number.isFinite(port) ? port : 4455,
		password: settings.password || undefined,
	};
}
