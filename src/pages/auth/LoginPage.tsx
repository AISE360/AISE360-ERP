import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserRound,
  WifiOff,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import {
  ADMIN_CONTACT,
  LAST_EMAIL_KEY,
  authErrorMessage,
  isValidEmail,
  signInWithEmail,
  takeAuthProblem,
  type AuthErrorCode,
} from '@/lib/auth'
import '../../styles/fonts.css'

type Phase = 'idle' | 'submitting' | 'success'

const ERROR_TITLES: Record<AuthErrorCode, string> = {
  not_invited: 'You are not on the list yet',
  inactive: 'Access is switched off',
  rate_limited: 'Slow down for a minute',
  not_deployed: 'Login service offline',
  network: 'Connection problem',
  invalid_email: 'Check the email',
  unknown: 'Could not sign you in',
}

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading: authLoading } = useAuthStore()
  const from = (location.state as { from?: string })?.from ?? '/dashboard'

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(LAST_EMAIL_KEY) ?? ''
    } catch {
      return ''
    }
  })
  const [phase, setPhase] = useState<Phase>('idle')
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [problemEmail, setProblemEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const [signedInAs, setSignedInAs] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  const emailProblem = useMemo(() => {
    if (!touched || !email) return ''
    return isValidEmail(email) ? '' : 'Enter a full email address, e.g. name@aise.com'
  }, [email, touched])

  const busy = phase === 'submitting'

  // The app signs out accounts that are not active members, so pick up the
  // reason it left behind (inactive / removed) and explain it here.
  useEffect(() => {
    const problem = takeAuthProblem()
    if (problem) {
      setErrorCode(problem.code)
      setErrorMessage(authErrorMessage(problem.code))
      if (problem.email) setProblemEmail(problem.email)
    }
  }, [])

  useEffect(() => {
    if (!authLoading && user) return
    const timer = setTimeout(() => inputRef.current?.focus(), 450)
    return () => clearTimeout(timer)
  }, [authLoading, user])

  if (!authLoading && user && phase !== 'success') {
    return <Navigate to={from} replace />
  }

  const resetError = () => {
    setErrorCode(null)
    setErrorMessage('')
    setProblemEmail('')
  }

  const shake = () => {
    cardRef.current?.classList.remove('animate-shake-x')
    void cardRef.current?.offsetWidth
    cardRef.current?.classList.add('animate-shake-x')
  }

  const fail = (code: AuthErrorCode, message?: string) => {
    setErrorCode(code)
    setErrorMessage(message || authErrorMessage(code))
    shake()
  }

  const submit = async () => {
    setTouched(true)
    if (!isValidEmail(email)) {
      fail('invalid_email', 'Enter a full email address, e.g. name@aise.com')
      inputRef.current?.focus()
      return
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      fail('network', 'You appear to be offline. Reconnect and try again.')
      return
    }

    resetError()
    setPhase('submitting')
    const result = await signInWithEmail(email)

    if (result.ok) {
      try {
        localStorage.setItem(LAST_EMAIL_KEY, email.trim().toLowerCase())
      } catch {
        /* private mode */
      }
      setSignedInAs(result.fullName || email.trim().toLowerCase())
      setPhase('success')
      setTimeout(() => navigate(from, { replace: true }), 750)
      return
    }

    setPhase('idle')
    setProblemEmail(email.trim().toLowerCase())
    fail(result.code ?? 'unknown', result.message)
  }

  const showAdminHint = errorCode === 'not_invited' || errorCode === 'inactive'
  const canRetry = Boolean(errorCode) && !showAdminHint
  const requestedEmail = problemEmail || email.trim().toLowerCase()

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-ink text-white lg:flex-row">
      {/* Animated brand wash */}
      <div className="aurora absolute inset-0 animate-aurora" aria-hidden="true" />
      <div
        className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(255,255,255,0.16),transparent_60%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-32 top-1/3 h-96 w-96 animate-float-slow rounded-full bg-bubblegum/30 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 animate-float rounded-full bg-sunny/30 blur-3xl"
        aria-hidden="true"
      />

      {/* Brand story */}
      <section className="relative z-10 flex flex-1 flex-col justify-between gap-10 px-6 py-8 sm:px-10 lg:px-16 lg:py-14">
        <header className="flex animate-fade-in items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl border-2 border-white/70 bg-white p-1 shadow-pop">
            <img src="/logo.png" alt="" className="h-full w-full object-contain" />
          </span>
          <span>
            <span className="block font-display text-sm font-extrabold leading-tight tracking-tight text-white">
              AISE360 PVT LTD
            </span>
            <span className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-sunny">
              Executive Hub
            </span>
          </span>
        </header>

        <div className="max-w-xl">
          <span className="inline-flex animate-rise-in items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white/90 backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-mint" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
            </span>
            Members only
          </span>

          <h1
            className="mt-5 animate-rise-in text-balance font-display text-[clamp(2.4rem,6vw,4.2rem)] font-extrabold leading-[0.95] tracking-[-0.03em]"
            style={{ animationDelay: '80ms' }}
          >
            Everything the team runs on,{' '}
            <span
              className="font-normal italic text-sunny"
              style={{ fontFamily: "'Instrument Serif', serif" }}
            >
              in one place.
            </span>
          </h1>

          <p
            className="mt-5 max-w-md animate-rise-in text-sm font-semibold leading-relaxed text-white/75 sm:text-base"
            style={{ animationDelay: '160ms' }}
          >
            Projects, tasks, clients, finance, follow-ups and campaigns — live, in sync, and only
            for the people who work here.
          </p>

          <ul
            className="mt-8 flex animate-rise-in flex-wrap gap-2 text-[11px] font-bold text-white/85"
            style={{ animationDelay: '240ms' }}
          >
            {[
              { icon: ShieldCheck, label: 'Invite-only access' },
              { icon: Sparkles, label: 'No passwords to remember' },
              { icon: BadgeCheck, label: 'Role-based permissions' },
            ].map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 backdrop-blur-sm transition-colors hover:bg-white/15"
              >
                <Icon className="h-3.5 w-3.5 text-sunny" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <footer className="hidden items-center gap-2 text-[11px] font-semibold text-white/50 lg:flex">
          <Lock className="h-3.5 w-3.5" />
          Secured by Supabase Auth · AISE360 internal systems
        </footer>
      </section>

      {/* Sign in card */}
      <section className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2 sm:px-8 lg:py-14">
        <div
          ref={cardRef}
          className="w-full max-w-[440px] animate-scale-in rounded-[26px] border-2 border-ink bg-[#fffdf6] p-6 text-ink shadow-[8px_8px_0_0_#161d38] sm:p-8"
        >
          <div className="mb-6 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-cobalt">
                Sign in
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-tight">
                {phase === 'success' ? 'Welcome back.' : 'Your email is your key.'}
              </h2>
            </div>
            <span className="sticker sticker-sunny -rotate-6">No OTP</span>
          </div>

          {phase === 'success' ? (
            <div className="animate-rise-in py-6 text-center" role="status" aria-live="polite">
              <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-full border-2 border-ink bg-mint text-ink">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-mint/60" />
                <Check className="relative h-8 w-8" strokeWidth={3} />
              </span>
              <p className="mt-4 font-display text-lg font-extrabold">Signed in</p>
              <p className="mt-1 truncate text-sm font-semibold text-ink-soft">{signedInAs}</p>
              <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-faint">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Taking you to your dashboard…
              </p>
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void submit()
              }}
              noValidate
              className="space-y-4"
            >
              <div>
                <label htmlFor="login-email" className="label">
                  Work email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input
                    ref={inputRef}
                    id="login-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    spellCheck={false}
                    autoCapitalize="none"
                    placeholder="you@aise360.com"
                    value={email}
                    disabled={busy}
                    aria-invalid={Boolean(emailProblem)}
                    aria-describedby="login-email-help login-status"
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (errorCode) resetError()
                    }}
                    onBlur={() => setTouched(true)}
                    className="input py-3 pl-10 pr-10 text-[15px] tracking-tight"
                  />
                  {email && !busy && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmail('')
                        resetError()
                        inputRef.current?.focus()
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-ink-faint transition-colors hover:bg-cream-dark hover:text-ink"
                      aria-label="Clear email"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {busy && (
                    <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-cobalt" />
                  )}
                </div>
                <p id="login-email-help" className={emailProblem ? 'field-error' : 'hint mt-1.5'}>
                  {emailProblem || 'Only emails an admin has added can sign in.'}
                </p>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="btn-primary group flex w-full items-center justify-center gap-2 py-3 text-sm"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking access…
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </>
                )}
              </button>

              {/* Screen-reader + visual status */}
              <div id="login-status" aria-live="polite" aria-atomic="true">
                {errorCode && (
                  <div className="animate-rise-in rounded-2xl border-2 border-red-300 bg-red-50 p-3.5">
                    <p className="flex items-center gap-2 text-[13px] font-extrabold text-red-700">
                      {errorCode === 'network' ? (
                        <WifiOff className="h-4 w-4 shrink-0" />
                      ) : (
                        <Lock className="h-4 w-4 shrink-0" />
                      )}
                      {ERROR_TITLES[errorCode] ?? 'Could not sign you in'}
                    </p>
                    <p className="mt-1 text-xs font-semibold leading-relaxed text-red-700/90">
                      {errorMessage}
                    </p>

                    {showAdminHint && (
                      <div className="mt-3 rounded-xl border border-red-200 bg-white/80 p-3">
                        <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink-faint">
                          Ask an admin to add you
                        </p>
                        <a
                          href={`mailto:${ADMIN_CONTACT}?subject=${encodeURIComponent(
                            'AISE360 access request'
                          )}&body=${encodeURIComponent(
                            `Hi team,\n\nPlease add ${requestedEmail || 'my email'} to AISE360.\n\nThanks.`
                          )}`}
                          className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-extrabold text-cobalt underline decoration-2 underline-offset-2 hover:text-cobalt-dark"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          {ADMIN_CONTACT}
                        </a>
                      </div>
                    )}

                    {canRetry && (
                      <button
                        type="button"
                        onClick={() => {
                          resetError()
                          void submit()
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-red-700 hover:underline"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Try again
                      </button>
                    )}
                  </div>
                )}
              </div>
            </form>
          )}

          <div className="mt-6 border-t border-ink/10 pt-4">
            <div className="flex items-start gap-2.5 rounded-xl bg-cream-dark/60 p-3">
              <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" />
              <p className="text-[11px] font-semibold leading-relaxed text-ink-soft">
                New here? Membership is by invitation. Send your email to{' '}
                <a
                  href={`mailto:${ADMIN_CONTACT}?subject=AISE360%20access%20request`}
                  className="font-extrabold text-cobalt underline decoration-2 underline-offset-2"
                >
                  {ADMIN_CONTACT}
                </a>{' '}
                and an admin will add you. No password or code needed after that.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
