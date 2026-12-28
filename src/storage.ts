// Browser storage that never throws. It can be blocked, for example in private windows.

import { isRecord } from "./game/state";

const wrap = (area: () => Storage) => ({
  get(key: string): unknown {
    try {
      return JSON.parse(area().getItem(key) ?? "null");
    } catch {
      return null;
    }
  },
  set(key: string, value: unknown) {
    try {
      if (value === null) area().removeItem(key);
      else area().setItem(key, JSON.stringify(value));
    } catch {
      // The game works without it; only reloading loses more.
    }
  },
});

/** Lasts as long as the tab. */
export const tabStorage = wrap(() => sessionStorage);
/** Remembered on this device. */
export const deviceStorage = wrap(() => localStorage);

export const recordFrom = (value: unknown) => (isRecord(value) ? value : {});
