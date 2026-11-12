// Email-only sign-in for players: anyone who types an email gets a session for that email.
// No password and nothing is emailed. Creates the account on first use.
//
// Admins (super users and sport admins) get a one-time code by email instead, once a super user
// has turned that on (private.settings 'admin_sign_in_code'; see the migration for the off switch).
//
// Player response:  { token_hash }      -> app calls verifyOtp({ token_hash, type: 'magiclink' })
// Admin response:   { code_required }   -> app asks for the code, then verifyOtp({ email, token, type: 'email' })
//
// Deployed with verify_jwt = false because callers aren't signed in yet.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)

  let email = ''
  try {
    const body = await req.json()
    email = String(body?.email ?? '').trim().toLowerCase()
  } catch {
    /* fall through to validation */
  }
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return json({ error: 'Enter a valid email address.' }, 400)
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // First time: create the account (already confirmed, so no email goes out).
  const created = await admin.auth.admin.createUser({ email, email_confirm: true })
  if (created.error) {
    const alreadyExists =
      created.error.code === 'email_exists' || /already (been )?registered|already exists/i.test(created.error.message)
    if (!alreadyExists) return json({ error: created.error.message }, 500)
  }

  const needsCode = await admin.rpc('sign_in_requires_code', { p_email: email })
  if (needsCode.error) return json({ error: 'Could not sign in. Try again.' }, 500)

  if (needsCode.data === true) {
    // Supabase Auth emails the code (the Magic Link email template must include {{ .Token }}).
    const sent = await admin.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
    if (!sent.error) return json({ code_required: true, sent: true })
    const code = sent.error.code ?? ''
    if (code === 'over_request_rate_limit' || /after \d+ seconds?/i.test(sent.error.message)) {
      // A code went out moments ago; it's still good.
      return json({ code_required: true, sent: false })
    }
    if (code === 'email_address_not_authorized') {
      return json(
        {
          error:
            "Admin sign-in codes can't be emailed to this address yet. Ask your super user to finish the email setup.",
        },
        503,
      )
    }
    if (code === 'over_email_send_rate_limit' || sent.error.status === 429) {
      return json({ error: 'Too many sign-in emails in the last hour. Try again later.' }, 429)
    }
    return json({ error: sent.error.message || 'Could not send your sign-in code. Try again.' }, 500)
  }

  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  const tokenHash = link.data?.properties?.hashed_token
  if (link.error || !tokenHash) {
    return json({ error: link.error?.message ?? 'Could not sign in. Try again.' }, 500)
  }

  return json({ token_hash: tokenHash, new_account: !created.error })
})
