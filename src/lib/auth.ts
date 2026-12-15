import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types'

/**
 * Email-only sign in.
 *
 * Flow (no password, no OTP, no email round-trip):
 *   1. The browser asks the `email-login` edge function for a one-time token.
 *   2. The function checks the email against `profiles` — only invited,
 *      active members get a token. Everyone else is told to ask an admin.
 *   3. The browser exchanges the token for a normal Supabase session.
 *
 * The service-role key never leaves the edge function, and the token is
 * single-use + short lived, so nothing sensitive is exposed to the client.
 *
 * Signups are disabled at the Supabase project level, and profiles can no
 * longer be self-created, so this function is the only door in.
 */

export const ADMIN_CONTACT = 'contact@aise.com'
export const LAST_EMAIL_KEY = 'aise360:last-email'
export const AUTH_PROBLEM_KEY = 'aise360:auth-problem'

export type AuthErrorCode =
  | 'invalid_email'
  | 'not_invited'
  | 'inactive'
  | 'rate_limited'
  | 'not_deployed'
  | 'network'
  | 'unknown'

export interface LoginResult {
  ok: boolean
  code?: AuthErrorCode
  message?: string
  fullName?: string
}

type StoredProblem = { code: AuthErrorCode; email?: string }

const FRIENDLY: Record<AuthErrorCode, string> = {
  invalid_email: 'That email address does not look right.',
  not_invited: `This account is not registered with AISE360 yet. Ask an admin to add you (${ADMIN_CONTACT}).`,
  inactive: `Your access is switched off. Ask an admin to re-enable it (${ADMIN_CONTACT}).`,
  rate_limited: 'Too many attempts. Wait a minute and try again.',
  not_deployed: 'The login service is not reachable. Ask an admin to check the deployment.',
  network: 'Could not reach the server. Check your connection and try again.',
  unknown: 'Something went wrong while signing in. Try again.',
}

export function authErrorMessage(code: AuthErrorCode): string {
  return FRIENDLY[code]
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}

function normalize(email: string): string {
  return email.trim().toLowerCase()
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

/* ------------------------------------------------------------------ */
/* Membership gate                                                      */
/* ------------------------------------------------------------------ */

export type MembershipStatus = 'active' | 'inactive' | 'not_found' | 'unknown'

export interface Membership {
  status: MembershipStatus
  profile: Profile | null
}

/**
 * Looks up the signed-in account in `profiles`. `unknown` means the query
 * itself failed (offline / RLS hiccup) — callers must not sign anyone out on
 * `unknown`, or a flaky network would log the whole team out.
 */
export async function loadMembership(userId: string): Promise<Membership> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    console.error('Could not load membership:', error.message)
    return { status: 'unknown', profile: null }
  }
  if (!data) return { status: 'not_found', profile: null }
  if (data.is_active === false) return { status: 'inactive', profile: data as Profile }
  return { status: 'active', profile: data as Profile }
}

/**
 * Sign in leaves the page, so a membership refusal has to travel back to the
 * login screen through storage rather than component state.
 */
export function rememberAuthProblem(code: AuthErrorCode, email?: string) {
  try {
    const payload: StoredProblem = { code, email }
    sessionStorage.setItem(AUTH_PROBLEM_KEY, JSON.stringify(payload))
  } catch {
    /* private mode */
  }
}

export function takeAuthProblem(): { code: AuthErrorCode; email?: string } | null {
  try {
    const raw = sessionStorage.getItem(AUTH_PROBLEM_KEY)
    sessionStorage.removeItem(AUTH_PROBLEM_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredProblem
    if (!parsed?.code || !(parsed.code in FRIENDLY)) return null
    return parsed
  } catch {
    return null
  }
}

/* ------------------------------------------------------------------ */
/* Email sign in                                                        */
/* ------------------------------------------------------------------ */

async function readFunctionError(error: any): Promise<{ code?: string; message?: string }> {
  const context = error?.context
  if (context && typeof context.json === 'function') {
    try {
      const body = await context.clone().json()
      if (body) return { code: body.code ?? body.error, message: body.message }
    } catch {
      /* body was not JSON */
    }
  }
  return { code: error?.name === 'FunctionsHttpError' ? undefined : error?.name, message: error?.message }
}

async function requestLoginToken(email: string): Promise<{
  tokenHash?: string
  fullName?: string
  error?: LoginResult
}> {
  try {
    const { data, error } = (await withTimeout(
      supabase.functions.invoke('email-login', { body: { email } }),
      15000
    )) as { data: any; error: any }

    if (error) {
      const parsed = await readFunctionError(error)
      const code = (parsed.code ?? '').toLowerCase()
      if (code === 'not_invited' || code === 'inactive' || code === 'rate_limited') {
        return {
          error: {
            ok: false,
            code: code as AuthErrorCode,
            message: FRIENDLY[code as AuthErrorCode],
          },
        }
      }
      if (code === 'function_not_found' || /not found|failed to send/i.test(parsed.message ?? '')) {
        return { error: { ok: false, code: 'not_deployed', message: FRIENDLY.not_deployed } }
      }
      return { error: { ok: false, code: 'unknown', message: parsed.message || FRIENDLY.unknown } }
    }

    if (!data?.token_hash) {
      return { error: { ok: false, code: 'unknown', message: data?.message || FRIENDLY.unknown } }
    }

    return { tokenHash: data.token_hash as string, fullName: data.full_name as string | undefined }
  } catch {
    return { error: { ok: false, code: 'network', message: FRIENDLY.network } }
  }
}

export async function signInWithEmail(rawEmail: string): Promise<LoginResult> {
  const email = normalize(rawEmail)
  if (!isValidEmail(email)) {
    return { ok: false, code: 'invalid_email', message: FRIENDLY.invalid_email }
  }

  // 1. Ask the edge function for a one-time token (server-side membership check).
  const token = await requestLoginToken(email)
  if (token.error || !token.tokenHash) {
    return token.error ?? { ok: false, code: 'unknown', message: FRIENDLY.unknown }
  }

  // 2. Exchange the token for a session — same auth cookie/localStorage path
  //    as any other Supabase sign in, so RLS keeps working untouched.
  const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({
    type: 'magiclink',
    token_hash: token.tokenHash,
  })

  if (verifyError || !verified?.user) {
    return {
      ok: false,
      code: 'unknown',
      message: verifyError?.message || FRIENDLY.unknown,
    }
  }

  // 3. Best-effort audit trail for the admin alert email (never blocks login).
  try {
    await supabase.from('login_events').insert({
      user_id: verified.user.id,
      email,
      phone: verified.user.phone ?? null,
    })
  } catch {
    /* non-blocking */
  }

  return { ok: true, fullName: token.fullName }
}
