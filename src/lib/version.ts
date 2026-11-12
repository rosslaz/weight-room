// Set at build time from package.json (see vite.config.ts). Bump package.json and CHANGELOG.md with each release.
export const APP_VERSION = __APP_VERSION__
export const APP_COMMIT = __APP_COMMIT__
export const APP_BUILT = __APP_BUILT__

/** Ask the browser to look for a newer version now. A new one installs and the app reloads itself. */
export async function checkForUpdate(): Promise<'updating' | 'current' | 'unavailable'> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (!reg) return 'unavailable'
    await reg.update()
    return reg.installing || reg.waiting ? 'updating' : 'current'
  } catch {
    return 'unavailable'
  }
}
