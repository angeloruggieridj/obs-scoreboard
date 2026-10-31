// SPDX-License-Identifier: GPL-2.0-or-later
import type { VendorClient } from "./vendor";
import type { ScoreChangedEvent, StateChangedEvent } from "./protocol";

// The live copy of the plugin's text fields, keyed by the vendor field name ("clock", "home.score").
// It owns its own Map: a disconnect blanks it, and only a fresh sync (onSynced) fills it again, so
// stale values the client may still hold can never come back. Pure: no Stream Deck types here.
export class FieldCache {
  private fields = new Map<string, string>();
  private running = false;
  private isConnected = false;
  private readonly listeners: (() => void)[] = [];

  constructor(
    private readonly vendor: VendorClient,
    private readonly log: (message: string) => void = () => undefined,
  ) {}

  start(): void {
    this.vendor.on("StateChanged", (data) => this.applyStateChanged(data as StateChangedEvent));
    this.vendor.on("ScoreChanged", (data) => this.applyScoreChanged(data as ScoreChangedEvent));
    // A stopped clock emits no StateChanged, so every connect/reconnect seeds from GetFields/GetState.
    this.vendor.onSynced(() => this.sync());
    this.vendor.onStatus((connected) => this.setConnected(connected));
  }

  // undefined = unknown (not yet synced, disconnected, or a stat the sport does not use).
  get(key: string): string | undefined { return this.fields.get(key); }
  clockRunning(): boolean { return this.running; }
  connected(): boolean { return this.isConnected; }
  onChange(cb: () => void): void { this.listeners.push(cb); }

  private sync(): void {
    // The sync replaces the cache: a field the sport no longer reports must not linger.
    this.fields = new Map(Object.entries(this.vendor.getFields() ?? {}));
    this.running = this.vendor.getState()?.clockRunning ?? false;
    this.emit();
  }

  private setConnected(connected: boolean): void {
    this.isConnected = connected;
    if (!connected) {
      this.fields.clear();
      this.running = false;
    }
    this.emit();
  }

  private applyStateChanged(event: StateChangedEvent): void {
    for (const [key, value] of Object.entries(event.changed ?? {})) this.fields.set(key, value);
    this.running = event.clockRunning;
    this.emit();
  }

  private applyScoreChanged(event: ScoreChangedEvent): void {
    this.fields.set(event.team === "home" ? "home.score" : "away.score", String(event.score));
    this.emit();
  }

  // One failing listener must not keep the others from seeing the change.
  private emit(): void {
    for (const cb of this.listeners) {
      try {
        cb();
      } catch (err) {
        this.log(`obs-scoreboard: field listener failed: ${String(err)}`);
      }
    }
  }
}
