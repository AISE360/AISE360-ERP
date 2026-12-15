import { lazy, useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { useAuthStore, isPrivilegedRole } from '@/store/authStore'
import { loadMembership, rememberAuthProblem } from '@/lib/auth'
import type { Profile } from '@/types'

// Auth pages
import LoginPage from '@/pages/auth/LoginPage'

// App layout
import AppLayout from '@/components/layout/AppLayout'

// App pages - lazy loaded so the first paint stays small
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const ProjectsPage = lazy(() => import('@/pages/ProjectsPage'))
const ProjectDetailPage = lazy(() => import('@/pages/ProjectDetailPage'))
const TasksPage = lazy(() => import('@/pages/TasksPage'))
const DailyLogPage = lazy(() => import('@/pages/DailyLogPage'))
const ClientsPage = lazy(() => import('@/pages/ClientsPage'))
const FinancePage = lazy(() => import('@/pages/FinancePage'))
const ExpensesPage = lazy(() => import('@/pages/ExpensesPage'))
const InvoicesPage = lazy(() => import('@/pages/InvoicesPage'))
const FollowUpsPage = lazy(() => import('@/pages/FollowUpsPage'))
const NetworkingPage = lazy(() => import('@/pages/NetworkingPage'))
const BNIPage = lazy(() => import('@/pages/BNIPage'))
const CampaignsPage = lazy(() => import('@/pages/CampaignsPage'))
const ReconciliationPage = lazy(() => import('@/pages/ReconciliationPage'))
const TeamPage = lazy(() => import('@/pages/TeamPage'))
const FinancialPerformancePage = lazy(() => import('@/pages/FinancialPerformancePage'))
const IdeasPage = lazy(() => import('@/pages/IdeasPage'))
const CredentialsPage = lazy(() => import('@/pages/CredentialsPage'))

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthStore()
  const location = useLocation()
  const [stuck, setStuck] = useState(false)

  // Failsafe: if auth check hangs (slow network / blocked storage /
  // missing env), never leave the user on an infinite spinner. After 7s
  // offer a way out; after 10s force-stop loading so the redirect below runs.
  useEffect(() => {
    if (!loading) {
      setStuck(false)
      return
    }
    const warnTimer = setTimeout(() => setStuck(true), 7000)
    const forceTimer = setTimeout(() => useAuthStore.getState().setLoading(false), 10000)
    return () => {
      clearTimeout(warnTimer)
      clearTimeout(forceTimer)
    }
  }, [loading])

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand-600" />
      {stuck && (
        <div className="text-center">
          <p className="text-sm text-ink-soft">Taking too long to verify login…</p>
          <Link to="/login" state={{ from: location.pathname }} replace className="text-sm text-brand-600 hover:underline font-medium">
            Go to Login
          </Link>
        </div>
      )}
    </div>
  )
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return <>{children}</>
}

function CatchAll() {
  const { user, loading } = useAuthStore()
  if (loading) return null
  return <Navigate to={user ? '/dashboard' : '/login'} replace />
}

// Employees get bounced to /dashboard if they guess a finance URL.
// (Only reached after ProtectedRoute, so `user` is loaded here.)
function RequirePrivileged({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore()
  if (!user || !isPrivilegedRole(user.role)) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

/**
 * Resolves the signed-in account against the membership allowlist.
 *
 * Returns the profile only when the person is an active member. Everyone else
 * gets their session dropped and a reason handed to the login screen. A
 * `network` problem keeps the session (so a flaky connection does not log the
 * whole team out) but still refuses to open the app without a profile.
 */
async function resolveMember(user: { id: string; email?: string | null }): Promise<Profile | null> {
  const membership = await withTimeout(loadMembership(user.id), 7000, 'membership')

  if (membership.status === 'active' && membership.profile) return membership.profile

  if (membership.status === 'unknown') {
    rememberAuthProblem('network', user.email ?? undefined)
    return null
  }

  // Not on the list, or access is switched off — drop the token right away.
  try {
    await supabase.auth.signOut()
  } catch (err) {
    console.error('Could not sign out a non-member:', err)
  }
  rememberAuthProblem(
    membership.status === 'inactive' ? 'inactive' : 'not_invited',
    user.email ?? undefined
  )
  return null
}

// Race any promise against a timeout so a hung Supabase request
// (offline, blocked third-party storage, bad env) can't hang auth forever.
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer!)) as Promise<T>
}

export default function App() {
  const { setUser, setLoading } = useAuthStore()

  useEffect(() => {
    let mounted = true

    // Absolute failsafe: never stay in `loading` forever. If Supabase hangs
    // (offline, blocked storage, missing env on Netlify), force auth
    // resolution so ProtectedRoute can redirect to /login instead of
    // spinning infinitely on a deep link like /financial-performance.
    const failsafe = setTimeout(() => {
      if (mounted && useAuthStore.getState().loading) {
        console.warn('Auth init failsafe fired — forcing loading=false')
        setLoading(false)
      }
    }, 8000)

    const init = async () => {
      try {
        if (!isSupabaseConfigured) {
          // Misconfigured deploy — go straight to login, don't spin.
          if (mounted) setLoading(false)
          return
        }
        const { data: { session } } = await withTimeout(
          supabase.auth.getSession(),
          7000,
          'getSession'
        )
        if (!mounted) return
        if (session?.user) {
          const profile = await resolveMember(session.user)
          if (mounted) setUser(profile ?? null)
        }
      } catch (err) {
        console.error('Auth init failed:', err)
      } finally {
        if (mounted) {
          setLoading(false)
          clearTimeout(failsafe)
        }
      }
    }
    init()

    // Listen for auth changes
    let subscription: { unsubscribe: () => void } | null = null
    try {
      const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
        try {
          if (session?.user) {
            const profile = await resolveMember(session.user)
            if (mounted) setUser(profile ?? null)
          } else {
            if (mounted) setUser(null)
          }
        } catch (err) {
          console.error('Auth state change failed:', err)
        } finally {
          if (mounted) setLoading(false)
        }
      })
      subscription = data.subscription
    } catch (err) {
      console.error('Failed to subscribe to auth changes:', err)
      if (mounted) setLoading(false)
    }

    return () => {
      mounted = false
      clearTimeout(failsafe)
      subscription?.unsubscribe()
    }
  }, [setUser, setLoading])

  return (
    <BrowserRouter>
      <Routes>
        {/* Auth - email only, membership is invite-based */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<Navigate to="/login" replace />} />
        <Route path="/forgot-password" element={<Navigate to="/login" replace />} />

        {/* App */}
        <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="daily-log" element={<DailyLogPage />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="finance" element={<RequirePrivileged><FinancePage /></RequirePrivileged>} />
          <Route path="financial-performance" element={<RequirePrivileged><FinancialPerformancePage /></RequirePrivileged>} />
          <Route path="expenses" element={<RequirePrivileged><ExpensesPage /></RequirePrivileged>} />
          <Route path="invoices" element={<RequirePrivileged><InvoicesPage /></RequirePrivileged>} />
          <Route path="follow-ups" element={<FollowUpsPage />} />
          <Route path="networking" element={<NetworkingPage />} />
          <Route path="bni" element={<BNIPage />} />
          <Route path="campaigns" element={<CampaignsPage />} />
          <Route path="reconciliation" element={<RequirePrivileged><ReconciliationPage /></RequirePrivileged>} />
          <Route path="team" element={<TeamPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="credentials" element={<RequirePrivileged><CredentialsPage /></RequirePrivileged>} />
        </Route>

        <Route path="*" element={<CatchAll />} />
      </Routes>
    </BrowserRouter>
  )
}
