// Works out which phone and browser this is, so the home-screen directions can name the right buttons.
// Pure function of the user agent so it can be checked against sample phones.

export type InstallTarget =
  | { kind: 'ios-safari'; ipad: boolean; safari26: boolean }
  | { kind: 'ios-chrome'; ipad: boolean }
  | { kind: 'ios-other'; browser: string }
  | { kind: 'ios-in-app'; app: string | null }
  | { kind: 'android-chrome' }
  | { kind: 'android-samsung' }
  | { kind: 'android-firefox' }
  | { kind: 'android-other'; browser: string }
  | { kind: 'android-in-app'; app: string | null }
  | { kind: 'desktop' }

// Apps whose built-in browser can't add anything to the home screen. Links from group chats and
// social apps usually open in one of these.
const IN_APP: [RegExp, string][] = [
  [/Instagram/i, 'Instagram'],
  [/Snapchat/i, 'Snapchat'],
  [/FBAN|FBAV|FB_IAB|FBIOS/, 'Facebook'],
  [/musical_ly|TikTok|BytedanceWebview/i, 'TikTok'],
  [/GroupMe/i, 'GroupMe'],
  [/Discord/i, 'Discord'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/\bTwitter/i, 'X'],
  [/\bLine\//, 'LINE'],
  [/MicroMessenger/i, 'WeChat'],
  [/\bGSA\//, 'the Google app'],
]

function inAppName(ua: string): string | null {
  for (const [re, name] of IN_APP) if (re.test(ua)) return name
  return null
}

export function detectInstallTarget(
  ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  touchPoints: number = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints || 0,
): InstallTarget {
  // iPads ask for desktop sites, so they look like a Mac; a touch screen gives them away.
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)
  const ios = ipad || /iPhone|iPod/.test(ua)

  if (ios) {
    const app = inAppName(ua)
    if (app) return { kind: 'ios-in-app', app }
    if (/CriOS\//.test(ua)) return { kind: 'ios-chrome', ipad }
    if (/FxiOS\//.test(ua)) return { kind: 'ios-other', browser: 'Firefox' }
    if (/EdgiOS\//.test(ua)) return { kind: 'ios-other', browser: 'Edge' }
    if (/OPiOS\/|OPT\//.test(ua)) return { kind: 'ios-other', browser: 'Opera' }
    if (/DuckDuckGo|Ddg\//.test(ua)) return { kind: 'ios-other', browser: 'DuckDuckGo' }
    // Safari says "Version/… Safari/…"; an app's built-in browser usually leaves those out.
    if (!/Safari\//.test(ua) || !/Version\/\d/.test(ua)) return { kind: 'ios-in-app', app: null }
    // Safari 26 (iOS 26) moved Share behind the ••• button. The OS number in the user agent is frozen,
    // so go by Safari's own version.
    const major = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0)
    return { kind: 'ios-safari', ipad, safari26: major >= 26 }
  }

  if (/Android/i.test(ua)) {
    const app = inAppName(ua)
    // "; wv)" marks Android's built-in web view, which apps use to show links.
    if (app || /;\s?wv\)/.test(ua)) return { kind: 'android-in-app', app }
    if (/SamsungBrowser\//.test(ua)) return { kind: 'android-samsung' }
    if (/Firefox\//.test(ua)) return { kind: 'android-firefox' }
    if (/EdgA\//.test(ua)) return { kind: 'android-other', browser: 'Edge' }
    if (/OPR\//.test(ua)) return { kind: 'android-other', browser: 'Opera' }
    if (/Chrome\//.test(ua)) return { kind: 'android-chrome' }
    return { kind: 'android-other', browser: 'this browser' }
  }

  return { kind: 'desktop' }
}

/** True when the app is already running from the home screen (or as an installed desktop app). */
export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}
