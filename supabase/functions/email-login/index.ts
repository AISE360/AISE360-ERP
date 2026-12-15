// Passwordless, OTP-less sign in for AISE360.
//
// POST { "email": "person@aise.com" }
//   → 200 { token_hash, email, full_name }
//   → 403 { code: "not_invited" }  email is not an invited member
//   → 403 { code: "inactive" }     member exists but access is switched off
//   → 429 { code: "rate_limited" }
//
// The browser immediately exchanges `token_hash` with
// supabase.auth.verifyOtp({ type: 'magiclink', token_hash }) to get a session.
// The service-role key never leaves this function, and no email is sent.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// Soft per-instance throttle. Edge isolates are short lived, so this is a
// speed bump rather than a hard guarantee — good enough for an internal tool.
const WINDOW_MS = 60_000
const MAX_ATTEMPTS = 10
const attempts = new Map<string, { count: number; resetAt: number }>()

function rateLimited(key: string): boolean {
  const now = Date.now()
  const entry = attempts.get(key)
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }
  entry.count += 1
  return entry.count > MAX_ATTEMPTS
}

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

// Escape Postgres ILIKE wildcards so an email can never widen the match.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ code: 'method_not_allowed' }, 405)

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('cf-connecting-ip') ||
    'unknown'
  if (rateLimited(ip)) {
    return json({ code: 'rate_limited', message: 'Too many attempts. Try again in a minute.' }, 429)
  }

  let email = ''
  try {
    const payload = await req.json()
    email = String(payload?.email ?? '').trim().toLowerCase()
  } catch {
    return json({ code: 'invalid_email', message: 'Invalid request body.' }, 400)
  }

  if (!EMAIL_RE.test(email) || email.length > 254) {
    return json({ code: 'invalid_email', message: 'Enter a valid email address.' }, 400)
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // 1. Membership gate — only emails already in `profiles` may sign in.
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, email, full_name, role, is_active')
    .ilike('email', escapeLike(email))
    .maybeSingle()

  if (profileError) {
    console.error('profiles lookup failed', profileError.message)
    return json({ code: 'server_error', message: 'Could not verify membership.' }, 500)
  }
  if (!profile) {
    return json(
      { code: 'not_invited', message: 'This email is not registered. Ask an admin to add you.' },
      403
    )
  }
  if (profile.is_active === false) {
    return json(
      { code: 'inactive', message: 'This account is switched off. Ask an admin to re-enable it.' },
      403
    )
  }

  // 2. Mint a one-time token. Create the auth user first if the profile
  //    exists but auth.users somehow does not (e.g. manual SQL inserts).
  const mint = () => admin.auth.admin.generateLink({ type: 'magiclink', email })

  let link = await mint()
  if (link.error) {
    const missing = /not found|no user|user_not_found/i.test(link.error.message ?? '')
    if (!missing) {
      console.error('generateLink failed', link.error.message)
      return json({ code: 'server_error', message: 'Could not create a sign-in token.' }, 500)
    }
    const created = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { full_name: profile.full_name ?? email.split('@')[0] },
    })
    if (created.error) {
      console.error('createUser failed', created.error.message)
      return json({ code: 'server_error', message: 'Could not prepare this account.' }, 500)
    }
    link = await mint()
    if (link.error) {
      console.error('generateLink retry failed', link.error.message)
      return json({ code: 'server_error', message: 'Could not create a sign-in token.' }, 500)
    }
  }

  const tokenHash = link.data?.properties?.hashed_token
  if (!tokenHash) {
    return json({ code: 'server_error', message: 'No token returned.' }, 500)
  }

  return json({ token_hash: tokenHash, email, full_name: profile.full_name ?? null })
})
