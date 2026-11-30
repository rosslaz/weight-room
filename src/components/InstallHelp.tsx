import { useEffect, useRef, useState, type ReactNode } from 'react'
import { APP_NAME } from '../lib/supabase'
import { getInstallPrompt, onInstallPromptChange, promptInstall } from '../lib/install'
import { detectInstallTarget, isStandalone, type InstallTarget } from '../lib/device'
import { IconAddSquare, IconDots, IconKebab, IconMenu, IconShare } from './Icons'

// "Put it on your home screen": steps for the phone and browser this is, with the other phones folded
// away in case the guess is wrong. Hidden once the app runs from the home screen.
export default function InstallHelp() {
  const [canInstall, setCanInstall] = useState(() => !!getInstallPrompt())
  const [target] = useState(() => detectInstallTarget())
  useEffect(() => onInstallPromptChange(() => setCanInstall(!!getInstallPrompt())), [])

  if (isStandalone()) return null
  return (
    <section className="section install-help">
      <h2 className="section-title">Put it on your home screen</h2>
      <p className="hint">Installed, it opens full screen like an app and works with no signal.</p>
      <DeviceSteps target={target} canInstall={canInstall} />
      <OtherDevices current={target} />
    </section>
  )
}

function DeviceSteps({ target, canInstall }: { target: InstallTarget; canInstall: boolean }) {
  switch (target.kind) {
    case 'ios-safari': {
      const device = target.ipad ? 'iPad' : 'iPhone'
      return (
        <Steps label={`On your ${device} (Safari)`}>
          {target.ipad ? (
            <li>
              Tap the <strong>Share</strong> button <IconShare /> at the top of the screen. Don’t see it? Tap{' '}
              <IconDots /> (three dots) next to the address bar, then <strong>Share</strong>.
            </li>
          ) : target.safari26 ? (
            <li>
              Tap <IconDots /> (three dots) next to the address bar, then tap <strong>Share</strong> <IconShare />. If you
              see the Share button on its own, just tap that.
            </li>
          ) : (
            <li>
              Tap the <strong>Share</strong> button <IconShare /> (a square with an arrow) at the bottom of the screen.
            </li>
          )}
          <AddToHomeScreenStep />
          <li>
            {target.safari26 ? (
              <>
                Leave <strong>Open as Web App</strong> on and tap <strong>Add</strong>.
              </>
            ) : (
              <>
                Tap <strong>Add</strong>.
              </>
            )}
          </li>
          <SignInAgainStep />
        </Steps>
      )
    }

    case 'ios-chrome':
      return (
        <Steps label={`On your ${target.ipad ? 'iPad' : 'iPhone'} (Chrome)`}>
          <li>
            Tap the <strong>Share</strong> button <IconShare /> in the address bar, top right.
          </li>
          <AddToHomeScreenStep />
          <li>
            Tap <strong>Add</strong>.
          </li>
          <SignInAgainStep />
        </Steps>
      )

    case 'ios-other':
      return (
        <>
          <Steps
            label={`On your iPhone (${target.browser})`}
            intro={`${target.browser} hides this in different places. Safari is the sure way:`}
          >
            <li>
              Tap <strong>Copy link</strong> below, open Safari, paste it in the address bar and go.
            </li>
            <SafariShortStep />
            <SignInAgainStep />
          </Steps>
          <CopyLink />
        </>
      )

    case 'ios-in-app':
      return (
        <>
          <Steps
            label={target.app ? `You’re in ${target.app}’s built-in browser` : 'You’re in an app’s built-in browser'}
            intro={`It can’t add ${APP_NAME} to your home screen. Open it in Safari first:`}
          >
            <li>
              Tap <IconDots /> or <IconShare /> in {target.app ?? 'the app'} and choose <strong>Open in Safari</strong>{' '}
              (some apps say <strong>Open in browser</strong>). No option? Tap <strong>Copy link</strong> below, open
              Safari and paste it in the address bar.
            </li>
            <SafariShortStep />
            <SignInAgainStep />
          </Steps>
          <CopyLink />
        </>
      )

    case 'android-chrome':
      return (
        <>
          <Steps label="On your Android phone (Chrome)" install={canInstall}>
            <li>
              Tap <IconKebab /> (three dots) at the top right.
            </li>
            <li>
              Tap <strong>Install app</strong>. On some phones it’s <strong>Add to Home screen</strong>, then{' '}
              <strong>Install</strong>.
            </li>
            <li>
              Tap <strong>Install</strong>, then open {APP_NAME} from your home screen.
            </li>
          </Steps>
          {!canInstall && (
            <p className="hint">If the menu says Open app instead, it’s already installed. Look for the Falcon.</p>
          )}
        </>
      )

    case 'android-samsung':
      return (
        <Steps label="On your Samsung (Samsung Internet)" install={canInstall}>
          <li>
            If there’s an install icon in the address bar, tap it, then tap <strong>Install</strong>.
          </li>
          <li>
            No icon? Tap <IconMenu /> (three lines) at the bottom right, then <strong>Add page to</strong> →{' '}
            <strong>Home screen</strong> → <strong>Add</strong>.
          </li>
          <li>Open {APP_NAME} from your home screen.</li>
        </Steps>
      )

    case 'android-firefox':
      return (
        <Steps label="On your Android phone (Firefox)" install={canInstall}>
          <li>
            Tap <IconKebab /> (three dots) at the top or bottom right.
          </li>
          <li>
            Tap <strong>Install</strong> (or <strong>Add to Home screen</strong>), then <strong>Add</strong>.
          </li>
          <li>Open {APP_NAME} from your home screen.</li>
        </Steps>
      )

    case 'android-other':
      return (
        <>
          <Steps
            label={`On your Android phone (${target.browser})`}
            intro={`Every browser words this a little differently.`}
            install={canInstall}
          >
            <li>
              Open {target.browser}’s menu and look for <strong>Install app</strong> or{' '}
              <strong>Add to Home screen</strong>.
            </li>
            <li>
              Not there? Tap <strong>Copy link</strong> below, open Chrome and paste it in the address bar. Then tap{' '}
              <IconKebab /> → <strong>Install app</strong>.
            </li>
          </Steps>
          <CopyLink />
        </>
      )

    case 'android-in-app':
      return (
        <>
          <Steps
            label={target.app ? `You’re in ${target.app}’s built-in browser` : 'You’re in an app’s built-in browser'}
            intro={`It can’t add ${APP_NAME} to your home screen. Open it in Chrome first:`}
          >
            <li>
              Tap <IconKebab /> or <IconDots /> in {target.app ?? 'the app'} and choose <strong>Open in Chrome</strong>{' '}
              (or <strong>Open in browser</strong>). No option? Tap <strong>Copy link</strong> below, open Chrome and
              paste it in the address bar.
            </li>
            <li>
              In Chrome, tap <IconKebab /> → <strong>Install app</strong> (or <strong>Add to Home screen</strong> →{' '}
              <strong>Install</strong>).
            </li>
            <li>Open {APP_NAME} from your home screen.</li>
          </Steps>
          <CopyLink />
        </>
      )

    case 'desktop':
      return (
        <div className="install-device">
          <p className="install-device-label">On a computer</p>
          <p className="muted">{APP_NAME} is made for your phone. Open this address on your phone and add it there:</p>
          <CopyLink />
          {canInstall && (
            <div className="install-now">
              <button className="btn" onClick={() => void promptInstall()}>
                Install on this computer
              </button>
            </div>
          )}
        </div>
      )
  }
}

// A device's steps. When the browser offers its own one-tap install, that button comes first and the
// steps fold underneath it as a backup.
function Steps({
  label,
  intro,
  install,
  children,
}: {
  label: string
  intro?: ReactNode
  install?: boolean
  children: ReactNode
}) {
  return (
    <div className="install-device">
      <p className="install-device-label">{label}</p>
      {intro && <p className="install-intro">{intro}</p>}
      {install ? (
        <>
          <div className="install-now">
            <button className="btn btn-primary" onClick={() => void promptInstall()}>
              Install app
            </button>
            <p className="hint">Then open {APP_NAME} from your home screen.</p>
          </div>
          <details className="install-other">
            <summary>Button didn’t work?</summary>
            <ol className="steps">{children}</ol>
          </details>
        </>
      ) : (
        <ol className="steps">{children}</ol>
      )}
    </div>
  )
}

const AddToHomeScreenStep = () => (
  <li>
    Scroll down and tap <strong>Add to Home Screen</strong> <IconAddSquare />. Not in the list? Tap{' '}
    <strong>View More</strong> or <strong>Edit Actions</strong> to find it.
  </li>
)

const SafariShortStep = () => (
  <li>
    In Safari, tap <strong>Share</strong> <IconShare /> (on newer iPhones it’s under <IconDots /> next to the address
    bar), then <strong>Add to Home Screen</strong> → <strong>Add</strong>.
  </li>
)

// On iPhone and iPad the home-screen app keeps its own storage, so it doesn't share Safari's sign-in.
const SignInAgainStep = () => (
  <li>
    Open {APP_NAME} from your home screen and sign in with your email once more. The home-screen app keeps its own
    sign-in.
  </li>
)

// In case the guess is wrong: the usual phones, folded away.
function OtherDevices({ current }: { current: InstallTarget }) {
  const others: InstallTarget[] = (
    [
      { kind: 'ios-safari', ipad: false, safari26: true },
      { kind: 'android-chrome' },
      { kind: 'android-samsung' },
    ] as InstallTarget[]
  ).filter((t) => t.kind !== current.kind)
  return (
    <details className="install-other">
      <summary>Different phone or browser?</summary>
      {others.map((t) => (
        <DeviceSteps key={t.kind} target={t} canInstall={false} />
      ))}
    </details>
  )
}

function CopyLink() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const addr = useRef<HTMLElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin)
      setState('copied')
    } catch {
      // Some built-in browsers block the clipboard: select the address so a long press copies it.
      if (addr.current) window.getSelection()?.selectAllChildren(addr.current)
      setState('failed')
    }
  }
  return (
    <div className="copy-link">
      <code ref={addr}>{window.location.host}</code>
      <button type="button" className="btn-link" onClick={() => void copy()}>
        {state === 'copied' ? 'Copied' : 'Copy link'}
      </button>
      {state === 'failed' && <p className="hint">Press and hold the address to copy it.</p>}
    </div>
  )
}
