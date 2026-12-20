const GUARD = "kumarn-reload-at";
let started = false; // this page instance has already asked for a reload

/** True when this page has already started a reload to pick up new files. */
export function reloadStarted(): boolean {
  return started;
}

/** Reload once after an update. Returns false when a reload cannot help (offline, already trying, or tried very recently). */
export function reloadForUpdate(): boolean {
  if (started || navigator.onLine === false) return false;
  try {
    const at = Number(sessionStorage.getItem(GUARD)) || 0;
    if (Date.now() - at < 30_000) return false; // the previous reload did not help: do not loop
  } catch { /* private mode */ }
  try { sessionStorage.setItem(GUARD, String(Date.now())); } catch { /* private mode */ }
  started = true;
  window.location.reload();
  return true;
}

/**
 * After a new build, an already-open tab still points at the previous JavaScript
 * file names. Pressing a button that downloads a piece of the app then tries to
 * fetch a file that no longer exists and the screen stays blank until the page is
 * refreshed. Vite reports this as "vite:preloadError"; reload once so the tab
 * picks up the current index.html and the matching files.
 */
export function registerChunkRecovery() {
  window.addEventListener("vite:preloadError", (e) => {
    // Only silence Vite when we really are reloading; otherwise let the error reach
    // the error boundary, which offers the person a Reload button.
    if (reloadForUpdate()) e.preventDefault();
  });
}
