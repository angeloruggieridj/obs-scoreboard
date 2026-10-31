// SPDX-License-Identifier: GPL-2.0-or-later
import {
	action,
	SingletonAction,
	type DidReceiveSettingsEvent,
	type KeyDownEvent,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";

import type { FieldCache } from "./fields";
import { KeyPainter } from "./keyPainter";
import { command, type ActionSettings } from "./settings";
import type { VendorClient } from "./vendor";

// `ActionSettings` is an interface, so it lacks the implicit index signature the SDK's
// `SingletonAction<T extends JsonObject>` needs; a mapped type keeps the same fields and adds it.
type Settings = { [K in keyof ActionSettings]: ActionSettings[K] };

// One {@link SingletonAction} per protocol command. A shared client and field cache are created in
// plugin.ts and passed to every constructor; a key that shows a value (`showsValue`) paints
// {@link legacyTitle} for each visible instance with its own settings.
export class CommandAction extends SingletonAction<Settings> {
	private readonly painter: KeyPainter;

	constructor(
		protected readonly vendor: VendorClient,
		protected readonly cache: FieldCache,
		private readonly id: string,
		showsValue: boolean,
	) {
		super();
		this.painter = new KeyPainter(cache, id, showsValue);
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const call = command(this.id, ev.payload.settings);
		if (!call) return;
		const result = await this.vendor.request(call.type, call.data);
		if (result.result !== "ok") await ev.action.showAlert();
	}

	override async onWillAppear(ev: WillAppearEvent<Settings>): Promise<void> {
		if (ev.action.isKey()) await this.painter.paint(ev.action, ev.payload.settings);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): Promise<void> {
		if (ev.action.isKey()) await this.painter.paint(ev.action, ev.payload.settings);
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		this.painter.forget(ev.action.id);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.clock-toggle" })
export class ClockToggleAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "clock-toggle", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.clock-start" })
export class ClockStartAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "clock-start", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.clock-stop" })
export class ClockStopAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "clock-stop", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.clock-reset" })
export class ClockResetAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "clock-reset", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.clock-adjust" })
export class ClockAdjustAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "clock-adjust", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.clock-set" })
export class ClockSetAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "clock-set", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.period-next" })
export class PeriodNextAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "period-next", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.period-prev" })
export class PeriodPrevAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "period-prev", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.score" })
export class ScoreAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "score", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.stat" })
export class StatAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "stat", true);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.set-team-name" })
export class SetTeamNameAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "set-team-name", false);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.penalty-add" })
export class PenaltyAddAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "penalty-add", false);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.penalty-edit" })
export class PenaltyEditAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "penalty-edit", false);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.penalty-cancel" })
export class PenaltyCancelAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "penalty-cancel", false);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.penalty-cancel-active" })
export class PenaltyCancelActiveAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "penalty-cancel-active", false);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.stoppage-set" })
export class StoppageSetAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "stoppage-set", false);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.stoppage-add" })
export class StoppageAddAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "stoppage-add", false);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.end-match" })
export class EndMatchAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "end-match", false);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.new-match" })
export class NewMatchAction extends CommandAction {
	constructor(vendor: VendorClient, cache: FieldCache) {
		super(vendor, cache, "new-match", false);
	}
}
