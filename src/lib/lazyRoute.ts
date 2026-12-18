import { ComponentType, lazy } from "react";
import { reloadForUpdate, reloadStarted } from "./chunkRecovery";

// Suspense stays on its spinner while the page reloads.
const WAIT_FOR_RELOAD = new Promise<never>(() => { /* never resolves */ });

/**
 * Route-level lazy loading with one automatic recovery.
 *
 * After a web/PWA update an already-open tab still points at the previous build's
 * JavaScript chunk names. Opening Kumarn then requests a file that no longer
 * exists. Vite may resolve that import with an empty module (after its preload
 * event was handled) or reject it, so both cases are treated as "reload once".
 */
export function lazyRoute<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    let mod: { default: T } | undefined;
    try {
      mod = await load();
    } catch (err) {
      if (reloadStarted() || reloadForUpdate()) return WAIT_FOR_RELOAD as Promise<{ default: T }>;
      throw err;
    }
    if (!mod || !mod.default) {
      if (reloadStarted() || reloadForUpdate()) return WAIT_FOR_RELOAD as Promise<{ default: T }>;
      throw new Error("Kumarn did not load.");
    }
    return mod;
  });
}
