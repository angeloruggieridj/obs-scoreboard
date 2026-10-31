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
import { ObsVendorClient, type VendorConfig } from "./vendor";

// Host/port/password are written to the global settings by the property inspector (Task 7.2.6).
type ConnectionSettings = { host?: string; port?: string | number; password?: string };

const vendor = new ObsVendorClient();
const fields = new FieldCache(vendor);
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
