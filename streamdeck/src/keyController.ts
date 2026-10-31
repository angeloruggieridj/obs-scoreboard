// SPDX-License-Identifier: GPL-2.0-or-later
import type { FieldCache } from "./fields";
import { ConfirmPress, keyCommand, keyText, type KeyKind, type KeySettings } from "./keys";
import type { RepaintLimiter } from "./limiter";
import { keySvg, svgDataUri } from "./renderer";
import type { VendorClient } from "./vendor";

// The slice of the SDK action the controller needs; the decorated adapters pass the real one.
export interface KeyAction {
  id: string;
  setImage(uri: string): Promise<void> | void;
  showAlert(): Promise<void> | void;
}

export const DEFAULT_RUN_COLOR = "#1e7f3a";
export const DEFAULT_STOP_COLOR = "#222222";
export const DEFAULT_TEXT_COLOR = "#ffffff";
export const NEUTRAL_COLOR = "#333333";
export const CONFIRM_WINDOW_MS = 3000;

interface Tracked {
  action: KeyAction;
  settings: KeySettings;
  queued?: string; // last svg handed to the limiter
  confirming: boolean;
  confirmSeq: number; // bumped whenever the prompt starts or ends; a timer only acts on its own
  dead: boolean; // forgotten: nothing may paint it any more
}

type Schedule = (fn: () => void, ms: number) => unknown;

// Press handling and painting of one key kind, for every visible instance of it. No SDK imports:
// the decorated actions are thin adapters around it, so it is tested with fakes.
export class KeyController {
  private readonly keys = new Map<string, Tracked>();

  constructor(
    private readonly vendor: VendorClient,
    private readonly cache: FieldCache,
    private readonly limiter: RepaintLimiter,
    private readonly kind: KeyKind,
    private readonly confirm: ConfirmPress = new ConfirmPress(CONFIRM_WINDOW_MS),
    private readonly schedule: Schedule = (fn, ms) => setTimeout(fn, ms),
    private readonly log: (message: string) => void = () => undefined,
  ) {
    cache.onChange(() => this.repaintAll());
  }

  // willAppear and didReceiveSettings: remember the settings, then repaint.
  async appear(action: KeyAction, settings: KeySettings): Promise<void> {
    const tracked = this.keys.get(action.id) ?? { action, settings, confirming: false, confirmSeq: 0, dead: false };
    tracked.action = action;
    tracked.settings = settings;
    this.keys.set(action.id, tracked);
    this.render(tracked);
  }

  forget(id: string): void {
    const tracked = this.keys.get(id);
    if (tracked) {
      tracked.dead = true;
      tracked.confirmSeq++;
    }
    this.keys.delete(id);
    this.limiter.cancel(id);
    this.confirm.release(id);
  }

  repaintAll(): void {
    for (const tracked of [...this.keys.values()]) this.render(tracked);
  }

  async press(action: KeyAction, settings: KeySettings): Promise<void> {
    // A press racing a disappear must not bring the key back: use a local entry then.
    const tracked = this.keys.get(action.id) ?? { action, settings, confirming: false, confirmSeq: 0, dead: true };
    tracked.action = action;
    tracked.settings = settings;

    const call = keyCommand(this.kind, settings);
    if (!call) return;
    if (this.kind === "match" && settings.op === "end-match") {
      if (!this.confirm.press(action.id)) {
        tracked.confirming = true;
        const seq = ++tracked.confirmSeq;
        this.render(tracked);
        this.schedule(() => {
          if (tracked.confirmSeq !== seq) return;
          tracked.confirming = false;
          this.render(tracked);
        }, CONFIRM_WINDOW_MS);
        return;
      }
      tracked.confirming = false;
      tracked.confirmSeq++;
      this.render(tracked);
    }
    try {
      const result = await this.vendor.request(call.type, call.data);
      if (result.result === "ok") return;
      this.log(`obs-scoreboard: ${call.type} answered ${result.result}${result.error ? `: ${result.error}` : ""}`);
    } catch (err) {
      this.log(`obs-scoreboard: ${call.type} failed: ${String(err)}`);
    }
    await action.showAlert();
  }

  // Never throws: render runs inside the cache's emit loop, so one key must not break the others.
  private render(tracked: Tracked): void {
    try {
      this.draw(tracked);
    } catch (err) {
      this.log(`obs-scoreboard: key render failed: ${String(err)}`);
    }
  }

  private draw(tracked: Tracked): void {
    if (tracked.dead) return;
    const s = tracked.settings;
    const connected = this.cache.connected();
    const text = keyText(this.kind, s, this.cache);
    let face = { caption: text.caption, value: connected ? text.value : "" };
    let background = NEUTRAL_COLOR;
    if (connected) {
      background = this.cache.clockRunning() ? (s.runColor || DEFAULT_RUN_COLOR) : (s.stopColor || DEFAULT_STOP_COLOR);
    }
    if (tracked.confirming) face = { caption: "", value: "PRESS AGAIN" };
    const svg = keySvg({ ...face, background, foreground: s.textColor || DEFAULT_TEXT_COLOR });
    if (tracked.queued === svg) return;
    tracked.queued = svg;
    const uri = svgDataUri(svg);
    // A failed paint forgets the memo, so the same face is tried again on the next repaint.
    const failed = (): void => {
      if (tracked.queued === svg) tracked.queued = undefined;
    };
    this.limiter.submit(tracked.action.id, () => {
      try {
        return Promise.resolve(tracked.action.setImage(uri)).catch(failed);
      } catch (err) {
        failed();
        throw err;
      }
    });
  }
}
