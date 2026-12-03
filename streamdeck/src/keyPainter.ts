// SPDX-License-Identifier: GPL-2.0-or-later
import type { FieldCache } from "./fields";
import { legacyTitle } from "./legacy";
import type { ActionSettings } from "./settings";

export interface PaintableKey {
  id: string;
  setTitle(title: string): Promise<void> | void;
}

interface Tracked {
  key: PaintableKey;
  settings: ActionSettings;
  painted?: string; // last title sent; undefined = nothing painted yet
}

// Paints the legacy title on every visible instance of one action, each with its own settings.
// No SDK imports: the decorated CommandAction is a thin adapter around it.
export class KeyPainter {
  private readonly keys = new Map<string, Tracked>();

  constructor(
    private readonly cache: FieldCache,
    private readonly id: string,
    private readonly showsValue: boolean,
  ) {
    if (showsValue) cache.onChange(() => void this.repaintAll());
  }

  // Called on willAppear and didReceiveSettings: remembers the settings, then repaints the key.
  async paint(key: PaintableKey, settings: ActionSettings): Promise<void> {
    if (!this.showsValue) return;
    const tracked = this.keys.get(key.id) ?? { key, settings };
    tracked.key = key;
    tracked.settings = settings;
    this.keys.set(key.id, tracked);
    await this.render(tracked);
  }

  forget(id: string): void { this.keys.delete(id); }

  async repaintAll(): Promise<void> {
    for (const tracked of [...this.keys.values()]) await this.render(tracked);
  }

  private async render(tracked: Tracked): Promise<void> {
    const title = legacyTitle(this.id, tracked.settings, this.cache);
    // Unknown and never painted: leave a title the user typed in an existing profile alone.
    if (tracked.painted === undefined && title === "") return;
    if (tracked.painted === title) return;
    tracked.painted = title;
    await tracked.key.setTitle(title);
  }
}
