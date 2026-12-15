import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  FolderKanban,
  Lightbulb,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { supabase } from '@/lib/supabase'
import { useAuthStore, useIsPrivileged } from '@/store/authStore'
import { formatCurrency, formatDate, getPriorityColor, toLocalDateKey } from '@/lib/utils'
import { getPresence } from '@/lib/presence'
import AnimatedNumber from '@/components/ui/AnimatedNumber'
import { RowsSkeleton, StatSkeleton } from '@/components/ui/Skeleton'
import type { DailyLog, FollowUp, Profile, Project } from '@/types'

const DAY_MS = 86_400_000

function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [todayLogs, setTodayLogs] = useState<(DailyLog & { founder: Profile })[]>([])
  const [expiring, setExpiring] = useState<FollowUp[]>([])
  const [founders, setFounders] = useState<Profile[]>([])
  const [financials, setFinancials] = useState<{
    revenue: number
    pending: number
    netProfit: number
  } | null>(null)
  const [ideasCount, setIdeasCount] = useState<number>(0)
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState(() => Date.now())
  const user = useAuthStore((s) => s.user)
  // Employees never see money on the dashboard (RLS also blocks the queries).
  const privileged = useIsPrivileged()

  const today = toLocalDateKey(new Date(now))

  const refreshTeamToday = useCallback(async () => {
    const currentDay = toLocalDateKey()
    const [{ data: logs }, { data: team }] = await Promise.all([
      supabase.from('daily_logs').select('*, founder:profiles(*)').eq('date', currentDay),
      supabase.from('profiles').select('*').eq('is_active', true),
    ])
    setTodayLogs((logs as any) ?? [])
    setFounders(team ?? [])
  }, [])

  useEffect(() => {
    async function load() {
      const currentDay = toLocalDateKey()
      const [
        { data: proj },
        { data: logs },
        { data: fu },
        { data: team },
        { data: fe },
        { data: ce },
        { count: ideasTotal },
      ] = await Promise.all([
        supabase.from('projects').select('*').order('created_at', { ascending: false }),
        supabase.from('daily_logs').select('*, founder:profiles(*)').eq('date', currentDay),
        supabase
          .from('follow_ups')
          .select('*')
          .eq('is_done', false)
          .order('expiry_date', { ascending: true, nullsFirst: false })
          .order('due_date')
          .limit(6),
        supabase.from('profiles').select('*').eq('is_active', true),
        supabase.from('financial_entries').select('*'),
        supabase.from('company_expenses').select('*'),
        supabase.from('ideas').select('*', { count: 'exact', head: true }),
      ])
      setProjects(proj ?? [])
      setTodayLogs((logs as any) ?? [])
      setExpiring((fu as any) ?? [])
      setFounders(team ?? [])
      setIdeasCount(ideasTotal ?? 0)

      if (fe && fe.length > 0) {
        const charged = fe.reduce((s, e) => s + Number(e.charged_amount), 0)
        const advance = fe.reduce((s, e) => s + Number(e.advance_amount), 0)
        const serviceExp = fe.reduce((s, e) => s + Number(e.expense_amount), 0)
        const compExp = (ce ?? []).reduce((s, c) => s + Number(c.amount), 0)
        const pending = Math.max(0, charged - advance)
        const profit = charged - serviceExp - compExp
        setFinancials({ revenue: advance, pending, netProfit: profit })
      }

      setLoading(false)
    }
    void load()

    const clockTimer = setInterval(() => setNow(Date.now()), 30_000)
    const pollTimer = setInterval(() => void refreshTeamToday(), 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setNow(Date.now())
        void refreshTeamToday()
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    const channel = supabase
      .channel('dashboard-team-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        void refreshTeamToday()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_logs' }, () => {
        void refreshTeamToday()
      })
      .subscribe()

    return () => {
      clearInterval(clockTimer)
      clearInterval(pollTimer)
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [refreshTeamToday])

  const activeProjects = projects.filter((p) => p.status === 'active').length
  const completedProjects = projects.filter((p) => p.status === 'completed').length
  const totalRevenue = financials?.revenue ?? projects.reduce((s, p) => s + (p.upfront_received ?? 0), 0)
  const totalBudget = projects.reduce((s, p) => s + (p.budget ?? 0), 0)
  const pendingAmount = financials?.pending ?? totalBudget - totalRevenue

  const revenueData = projects
    .filter((p) => p.status === 'completed')
    .slice(0, 6)
    .map((p) => ({
      name: (p.name ?? (p as any).title ?? '').slice(0, 10),
      budget: p.budget,
      received: p.upfront_received,
    }))

  const loggedFounderIds = new Set(todayLogs.map((l) => l.founder_id))
  const firstName = (user?.full_name ?? '').split(' ')[0] || 'team'
  const money = (value: number) => formatCurrency(value)

  const stats = [
    {
      label: 'Active projects',
      value: activeProjects,
      icon: FolderKanban,
      tone: 'bg-brand-50 text-cobalt',
      hint: `${projects.length} total`,
      format: (value: number) => String(Math.round(value)),
    },
    {
      label: 'Revenue received',
      value: privileged ? totalRevenue : 0,
      icon: Wallet,
      tone: 'bg-mint-soft text-emerald-700',
      hint: 'Collected so far',
      format: privileged ? money : () => '—',
    },
    {
      label: 'Pending payments',
      value: privileged ? pendingAmount : 0,
      icon: Clock,
      tone: 'bg-sunny-soft text-amber-700',
      hint: 'Balance to collect',
      format: privileged ? money : () => '—',
    },
    {
      label: privileged && financials ? 'Net profit' : 'Completed',
      value: privileged && financials ? financials.netProfit : completedProjects,
      icon: privileged && financials ? TrendingUp : CheckCircle2,
      tone:
        privileged && financials && financials.netProfit < 0
          ? 'bg-red-50 text-red-600'
          : 'bg-bubblegum-soft text-pink-700',
      hint: privileged && financials ? 'After all expenses' : 'Projects delivered',
      format: privileged && financials ? money : (value: number) => String(Math.round(value)),
    },
  ]

  return (
    <div className="mx-auto max-w-7xl space-y-5 sm:space-y-6">
      {/* Hero */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-cobalt">
            {formatDate(today)}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm font-semibold text-ink-soft">
            Here is what the team is doing right now.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 py-1.5 text-[11px] font-extrabold text-ink shadow-pop">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-mint" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
            </span>
            {founders.length} members · {todayLogs.length} logged today
          </span>
          {privileged && (
            <Link to="/financial-performance" className="btn-secondary flex items-center gap-1.5 text-xs">
              <TrendingUp className="h-3.5 w-3.5 text-cobalt" />
              Performance
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, index) => <StatSkeleton key={index} />)
          : stats.map((stat, index) => (
              <div
                key={stat.label}
                className="stat-tile animate-rise-in"
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`grid h-10 w-10 place-items-center rounded-xl border-2 border-ink/10 ${stat.tone}`}
                  >
                    <stat.icon className="h-5 w-5" />
                  </span>
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-ink-faint">
                    {stat.hint}
                  </span>
                </div>
                <p className="mt-3 font-display text-xl font-extrabold leading-none tracking-tight text-ink sm:text-2xl">
                  <AnimatedNumber value={stat.value} format={stat.format} />
                </p>
                <p className="mt-1.5 text-[11px] font-bold text-ink-soft">{stat.label}</p>
              </div>
            ))}
      </div>

      {/* Ideas strip */}
      <Link
        to="/ideas"
        className="group flex items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-gradient-to-r from-sunny/25 via-white to-bubblegum/15 p-4 shadow-pop transition-all duration-200 ease-spring hover:-translate-y-0.5 hover:shadow-card"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-ink bg-white text-lg shadow-pop">
            <Lightbulb className="h-5 w-5 text-amber-500" />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-extrabold text-ink">
              Ideas vault
              <span className="rounded-full border border-ink/15 bg-white px-2 py-0.5 text-[10px] font-extrabold text-ink-soft">
                {ideasCount} captured
              </span>
            </p>
            <p className="truncate text-[11px] font-semibold text-ink-soft">
              Park SaaS, startup and client ideas before they slip away.
            </p>
          </div>
        </div>
        <span className="hidden shrink-0 items-center gap-1 text-[11px] font-extrabold text-cobalt sm:flex">
          Open
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </Link>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        {/* Team today */}
        <section className="card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-ink">
              <Activity className="h-4 w-4 text-cobalt" />
              Team today
            </h2>
            <span className="rounded-full bg-cream-dark px-2 py-0.5 text-[10px] font-extrabold text-ink-soft">
              {todayLogs.length}/{founders.length}
            </span>
          </div>

          {loading ? (
            <RowsSkeleton rows={4} />
          ) : (
            <div className="space-y-3">
              {founders.map((founder) => {
                const isLogged = loggedFounderIds.has(founder.id)
                const log = todayLogs.find((l) => l.founder_id === founder.id)
                const presence = getPresence(founder.last_seen_at, now)
                return (
                  <div key={founder.id} className="flex items-start gap-2.5">
                    <div className="relative shrink-0">
                      <div
                        className={`grid h-9 w-9 place-items-center rounded-full border-2 text-[10px] font-extrabold ${
                          isLogged
                            ? 'border-ink/10 bg-mint-soft text-emerald-800'
                            : 'border-ink/10 bg-cream-dark text-ink-faint'
                        }`}
                      >
                        {founder.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <span
                        title={presence.label}
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                          presence.online ? 'bg-mint' : 'bg-ink/20'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-[13px] font-extrabold text-ink">
                          {founder.full_name}
                        </p>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${
                            isLogged ? 'bg-mint-soft text-emerald-800' : 'bg-cream-dark text-ink-faint'
                          }`}
                        >
                          {isLogged ? 'Logged' : 'No log'}
                        </span>
                      </div>
                      <p
                        className={`truncate text-[10px] font-bold ${
                          presence.online ? 'text-emerald-600' : 'text-ink-faint'
                        }`}
                      >
                        {presence.online ? 'Online now' : presence.label}
                      </p>
                      {log && (
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-ink-soft">
                          {log.description}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
              {founders.length === 0 && (
                <p className="text-xs font-semibold text-ink-faint">No team members yet.</p>
              )}
            </div>
          )}

          <Link
            to="/daily-log"
            className="mt-4 flex items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink/15 py-2 text-[11px] font-extrabold text-cobalt transition-colors hover:border-cobalt/40 hover:bg-brand-50/50"
          >
            + Add today&apos;s log
          </Link>
        </section>

        {/* Active projects */}
        <section className="card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-ink">
              <FolderKanban className="h-4 w-4 text-cobalt" />
              Active projects
            </h2>
            <Link to="/projects" className="text-[11px] font-extrabold text-cobalt hover:underline">
              View all
            </Link>
          </div>

          {loading ? (
            <RowsSkeleton rows={4} />
          ) : (
            <div className="space-y-1">
              {projects
                .filter((p) => p.status === 'active')
                .slice(0, 5)
                .map((project) => (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="group flex items-center justify-between gap-2 rounded-xl p-2 transition-colors hover:bg-cream-dark/60"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-extrabold text-ink">
                        {project.name ?? (project as any).title}
                      </p>
                      <p className="truncate text-[10px] font-semibold text-ink-faint">
                        {project.deadline ? `Due ${formatDate(project.deadline)}` : 'No deadline'}
                      </p>
                    </div>
                    <span
                      className={`badge shrink-0 border-2 border-ink/10 text-[9px] uppercase ${getPriorityColor(
                        project.priority
                      )}`}
                    >
                      {project.priority}
                    </span>
                  </Link>
                ))}
              {projects.filter((p) => p.status === 'active').length === 0 && (
                <p className="text-xs font-semibold text-ink-faint">No active projects.</p>
              )}
            </div>
          )}
        </section>

        {/* Expiring soon */}
        <section className="card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-ink">
              <Clock className="h-4 w-4 text-orange-500" />
              Expiring soon
            </h2>
            <Link to="/follow-ups" className="text-[11px] font-extrabold text-cobalt hover:underline">
              View all
            </Link>
          </div>

          {loading ? (
            <RowsSkeleton rows={4} />
          ) : (
            <div className="space-y-1">
              {expiring.map((fu) => {
                const exp = fu.expiry_date ?? fu.due_date
                const days = Math.round(
                  (new Date(exp).setHours(0, 0, 0, 0) - new Date(today).setHours(0, 0, 0, 0)) / DAY_MS
                )
                const badge =
                  days < 0 ? (
                    <span className="badge shrink-0 border-2 border-ink/10 bg-red-100 text-[9px] text-red-700">
                      {Math.abs(days)}d late
                    </span>
                  ) : days <= 30 ? (
                    <span className="badge shrink-0 border-2 border-ink/10 bg-orange-100 text-[9px] text-orange-700">
                      in {days}d
                    </span>
                  ) : (
                    <span className="badge shrink-0 border-2 border-ink/10 bg-cream-dark text-[9px] text-ink-soft">
                      in {days}d
                    </span>
                  )
                return (
                  <Link
                    key={fu.id}
                    to="/follow-ups"
                    className="flex items-center justify-between gap-2 rounded-xl p-2 transition-colors hover:bg-cream-dark/60"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-extrabold text-ink">{fu.title}</p>
                      <p className="truncate text-[10px] font-semibold text-ink-faint">
                        Expires {formatDate(exp)}
                      </p>
                    </div>
                    {badge}
                  </Link>
                )
              })}
              {expiring.length === 0 && (
                <p className="text-xs font-semibold text-ink-faint">Nothing expiring. 🎉</p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Revenue chart */}
      {privileged && revenueData.length > 0 && (
        <section className="card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-ink">
              <DollarSign className="h-4 w-4 text-cobalt" />
              Completed projects — budget vs received
            </h2>
            <span className="hidden rounded-full bg-cream-dark px-2 py-1 text-[10px] font-extrabold text-ink-soft sm:block">
              Last {revenueData.length}
            </span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={revenueData} barSize={18} margin={{ top: 4, right: 4, bottom: 0, left: -8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e6e2d8" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fontWeight: 700, fill: '#6b7392' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fontWeight: 700, fill: '#6b7392' }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <Tooltip
                cursor={{ fill: 'rgba(36, 71, 224, 0.06)' }}
                formatter={(value: number) => formatCurrency(value)}
                contentStyle={{
                  borderRadius: 12,
                  border: '2px solid #161d38',
                  fontWeight: 700,
                  fontSize: 12,
                  boxShadow: '2px 2px 0 0 #161d38',
                }}
              />
              <Bar dataKey="budget" fill="#c3d5fc" radius={[6, 6, 0, 0]} name="Budget" />
              <Bar dataKey="received" fill="#2447e0" radius={[6, 6, 0, 0]} name="Received" />
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}
    </div>
  )
}
