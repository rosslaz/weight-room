// Set at build time from package.json (see vite.config.ts). Bump package.json and CHANGELOG.md with each release.
export const APP_VERSION = __APP_VERSION__
export const APP_COMMIT = __APP_COMMIT__
export const APP_BUILT = __APP_BUILT__

export type UpdateStatus =
  | 'current' // already the latest
  | 'downloading' // a new version is installing
  | 'slow' // still installing after a while
  | 'ready' // installed; the app is reloading into it
  | 'failed' // the download started but didn't finish
  | 'offline'
  | 'unreachable' // couldn't reach the site to check
  | 'moved' // the site answers "not found": this copy's web address no longer works
  | 'unavailable' // this browser can't check (no service worker)

const SLOW_AFTER_MS = 45_000

/**
 * Ask the browser to look for a newer version, then follow it until it's running or has failed.
 * `onStatus` is called each time the status changes. Once the new version is active the page reloads
 * into it (registerSW in main.tsx usually does that first; this is the backstop).
 */
export async function checkForUpdate(
  onStatus: (status: UpdateStatus) => void,
  reload: () => void = () => window.location.reload(),
): Promise<void> {
  if (!navigator.onLine) return onStatus('offline')
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  if (!reg) return onStatus('unavailable')
  try {
    await reg.update()
  } catch {
    return onStatus(await whyCheckFailed(reg))
  }
  const worker = reg.installing ?? reg.waiting
  if (!worker) return onStatus('current')
  onStatus('downloading')
  follow(reg, worker, onStatus, reload)
}

function follow(
  reg: ServiceWorkerRegistration,
  worker: ServiceWorker,
  onStatus: (status: UpdateStatus) => void,
  reload: () => void,
) {
  const slow = setTimeout(() => onStatus('slow'), SLOW_AFTER_MS)
  const stop = () => {
    clearTimeout(slow)
    worker.removeEventListener('statechange', check)
  }
  function check() {
    if (worker.state === 'activated') {
      stop()
      onStatus('ready')
      setTimeout(reload, 800)
    } else if (worker.state === 'redundant') {
      stop()
      // A newer version can replace this one mid-download (two releases close together): follow that one.
      const next = reg.installing ?? reg.waiting
      if (next && next !== worker) follow(reg, next, onStatus, reload)
      else onStatus('failed')
    }
  }
  worker.addEventListener('statechange', check)
  check()
}

// The browser only says the check failed. Ask the site directly to tell "no connection" from "gone".
async function whyCheckFailed(reg: ServiceWorkerRegistration): Promise<UpdateStatus> {
  if (!navigator.onLine) return 'offline'
  const script = (reg.active ?? reg.waiting ?? reg.installing)?.scriptURL ?? new URL('sw.js', reg.scope).href
  try {
    const res = await fetch(script, { cache: 'no-store' })
    return res.status === 404 ? 'moved' : 'unreachable'
  } catch {
    return 'unreachable'
  }
}
