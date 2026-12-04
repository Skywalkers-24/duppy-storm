const KEY = 'duppy.reloaded'

/**
 * A new deploy deletes the old code files. A page that was opened before the deploy still asks for
 * them and gets a 404 when it lazy-loads a screen. Reload once to get the new version; the session
 * flag stops a reload loop if the file is really missing.
 */
export function reloadOnce(): void {
  try {
    if (sessionStorage.getItem(KEY)) return
    sessionStorage.setItem(KEY, '1')
  } catch {
    return
  }
  window.location.reload()
}

/** A lazy file loaded: allow one reload again for the next deploy. */
export function loadedOk(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* private mode */
  }
}
