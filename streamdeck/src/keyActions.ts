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
import type { KeyKind, KeySettings } from "./keys";
import { KeyController } from "./keyController";
import type { RepaintLimiter } from "./limiter";
import type { VendorClient } from "./vendor";

// A mapped type adds the index signature the SDK's `SingletonAction<T extends JsonObject>` needs.
type Settings = { [K in keyof KeySettings]: KeySettings[K] };

// Thin, untested adapter: every decision lives in KeyController (the SDK decorators cannot be
// transformed by the test runner).
export class KeyBaseAction extends SingletonAction<Settings> {
	private readonly controller: KeyController;

	constructor(vendor: VendorClient, cache: FieldCache, limiter: RepaintLimiter, kind: KeyKind, log?: (m: string) => void) {
		super();
		this.controller = new KeyController(vendor, cache, limiter, kind, undefined, undefined, log);
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		if (!ev.action.isKey()) return;
		return this.controller.press(ev.action, ev.payload.settings);
	}

	override async onWillAppear(ev: WillAppearEvent<Settings>): Promise<void> {
		if (!ev.action.isKey()) return;
		return this.controller.appear(ev.action, ev.payload.settings);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): Promise<void> {
		if (!ev.action.isKey()) return;
		return this.controller.appear(ev.action, ev.payload.settings);
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		this.controller.forget(ev.action.id);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.display" })
export class DisplayAction extends KeyBaseAction {
	constructor(vendor: VendorClient, cache: FieldCache, limiter: RepaintLimiter, log?: (m: string) => void) {
		super(vendor, cache, limiter, "display", log);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.clock" })
export class ClockKeyAction extends KeyBaseAction {
	constructor(vendor: VendorClient, cache: FieldCache, limiter: RepaintLimiter, log?: (m: string) => void) {
		super(vendor, cache, limiter, "clock", log);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.counter" })
export class CounterAction extends KeyBaseAction {
	constructor(vendor: VendorClient, cache: FieldCache, limiter: RepaintLimiter, log?: (m: string) => void) {
		super(vendor, cache, limiter, "counter", log);
	}
}

@action({ UUID: "com.angeloruggieri.obs-scoreboard.match" })
export class MatchAction extends KeyBaseAction {
	constructor(vendor: VendorClient, cache: FieldCache, limiter: RepaintLimiter, log?: (m: string) => void) {
		super(vendor, cache, limiter, "match", log);
	}
}
