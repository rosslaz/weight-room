import { useState, type FormEvent } from 'react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { APP_NAME, supabase } from '../lib/supabase'
import { readLastEmail, saveLastEmail } from '../lib/lastEmail'

type LoginResponse = { token_hash?: string; code_required?: boolean; sent?: boolean; error?: string }

// Players: type your email and you're in. Admins (once turned on): plus a code sent to that email.
export default function SignIn() {
  const [email, setEmail] = useState(readLastEmail)
  const [codeFor, setCodeFor] = useState<{ email: string; sent: boolean } | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  async function requestSignIn(addr: string): Promise<LoginResponse | null> {
    const { data, error: fnError } = await supabase.functions.invoke<LoginResponse>('email-login', {
      body: { email: addr },
    })
    if (!fnError && data) return data
    let message = data?.error
    if (fnError instanceof FunctionsHttpError) {
      try {
        message = (await fnError.context.json())?.error
      } catch {
        /* body wasn't JSON */
      }
    }
    setError(message || "Couldn't sign in. Check your connection and try again.")
    return null
  }

  async function signIn(e: FormEvent) {
    e.preventDefault()
    const addr = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr)) {
      setError('Enter your full email address.')
      return
    }
    if (!navigator.onLine) {
      setError("You're offline. Connect to sign in.")
      return
    }
    setBusy(true)
    setError(null)
    const data = await requestSignIn(addr)
    if (!data) return setBusy(false)
    if (data.code_required) {
      setBusy(false)
      setCode('')
      setCodeFor({ email: addr, sent: data.sent !== false })
      return
    }
    if (!data.token_hash) {
      setBusy(false)
      return setError("Couldn't sign in. Try again.")
    }
    const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' })
    setBusy(false)
    if (verifyError) return setError("Couldn't sign in. Try again.")
    saveLastEmail(addr)
    // The auth listener swaps this screen out.
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault()
    if (!codeFor) return
    const token = code.replace(/\D/g, '')
    if (token.length < 6) return setError('Enter the code from the email.')
    setBusy(true)
    setError(null)
    const { error: verifyError } = await supabase.auth.verifyOtp({ email: codeFor.email, token, type: 'email' })
    setBusy(false)
    if (verifyError) {
      return setError(
        navigator.onLine
          ? "That code didn't work. Use the code in the newest email, or send a new one."
          : "You're offline. Connect to sign in.",
      )
    }
    saveLastEmail(codeFor.email)
  }

  async function resend() {
    if (!codeFor) return
    setBusy(true)
    setError(null)
    setNote(null)
    const data = await requestSignIn(codeFor.email)
    setBusy(false)
    if (data?.code_required)
      setNote(data.sent === false ? 'A code was sent less than a minute ago. Check your email.' : 'New code sent.')
  }

  if (codeFor) {
    return (
      <div className="signin">
        <div className="signin-board">
          <img className="signin-logo" src="/falcon.png" alt="" width={112} height={112} />
          <h1 className="signin-title">Check your email</h1>
          <p className="signin-lede">
            Admin accounts sign in with a code. {codeFor.sent ? 'We emailed one' : 'We emailed one a moment ago'} to{' '}
            <strong>{codeFor.email}</strong>. It can take a minute, so check spam too.
          </p>
          <form onSubmit={submitCode} className="stack" noValidate>
            <label className="field">
              <span className="field-label">Code</span>
              <input
                className="code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
                autoFocus
              />
            </label>
            <button className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Checking…' : 'Sign in'}
            </button>
            <div className="row-between">
              <button type="button" className="btn-link" onClick={() => void resend()} disabled={busy}>
                Send a new code
              </button>
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setCodeFor(null)
                  setError(null)
                  setNote(null)
                }}
              >
                Use a different email
              </button>
            </div>
          </form>
          {note && (
            <p className="hint" role="status">
              {note}
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="signin">
      <div className="signin-board">
        <img className="signin-logo" src="/falcon.png" alt="" width={112} height={112} />
        <h1 className="signin-title">{APP_NAME}</h1>
        <p className="signin-lede">See the day's workout and log your weights. Last time's numbers are waiting for you.</p>

        <form onSubmit={signIn} className="stack" noValidate>
          <label className="field">
            <span className="field-label">Email</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="hint">Use the same email every time so your history follows you.</p>
        </form>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
