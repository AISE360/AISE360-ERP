import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { formatDate, getLastLocalDateKeys, toLocalDateKey } from '@/lib/utils'
import { getPresence } from '@/lib/presence'
import { UserCheck } from 'lucide-react'
import type { Profile, DailyLog, Task } from '@/types'

function sortMembers(members: Profile[]): Profile[] {
  return [...members].sort((a, b) => {
    const aTime = a.last_seen_at ? new Date(a.last_seen_at).getTime() : 0
    const bTime = b.last_seen_at ? new Date(b.last_seen_at).getTime() : 0
    if (bTime !== aTime) return bTime - aTime
    return a.full_name.localeCompare(b.full_name)
  })
}

export default function TeamPage() {
  const [team, setTeam] = useState<Profile[]>([])
  const [logs, setLogs] = useState<DailyLog[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState(() => Date.now())

  const today = toLocalDateKey(new Date(now))
  const last7 = getLastLocalDateKeys(7, new Date(now))

  const load = useCallback(async () => {
    const oldestDate = getLastLocalDateKeys(7)[0]
    const [{ data: t }, { data: l }, { data: tk }] = await Promise.all([
      supabase.from('profiles').select('*').eq('is_active', true),
      supabase.from('daily_logs').select('*').gte('date', oldestDate),
      supabase.from('tasks').select('*').in('status', ['todo', 'in-progress', 'testing']),
    ])
    setTeam(sortMembers(t ?? []))
    setLogs(l ?? [])
    setTasks(tk ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()

    // Keep relative presence ("Online now", "Active 5m ago") fresh without reload
    const clockTimer = setInterval(() => setNow(Date.now()), 30_000)
    const pollTimer = setInterval(() => void load(), 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setNow(Date.now())
        void load()
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    // Live updates when anyone signs in, sends a heartbeat, logs work, or updates a task
    const channel = supabase
      .channel('team-overview-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        void load()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_logs' }, () => {
        void load()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {
        void load()
      })
      .subscribe()

    return () => {
      clearInterval(clockTimer)
      clearInterval(pollTimer)
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [load])

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" /></div>

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-2">
        <UserCheck className="w-5 h-5 text-brand-600" />
        <h1 className="text-2xl font-bold text-ink">Team Overview</h1>
      </div>

      {/* Founder Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {team.map(member => {
          const memberLogs = logs.filter(l => l.founder_id === member.id)
          const todayLogs = memberLogs.filter(l => l.date === today)
          const todayHours = todayLogs.reduce((s, l) => s + Number(l.hours || 0), 0)
          const totalHoursWeek = memberLogs.reduce((s, l) => s + Number(l.hours || 0), 0)
          const activeTasks = tasks.filter(t => t.assignee_id === member.id)
          const daysActive = new Set(memberLogs.map(l => l.date)).size
          const presence = getPresence(member.last_seen_at, now)

          return (
            <div key={member.id} className="card p-5">
              <div className="flex items-start gap-3 mb-4">
                <div className="relative shrink-0">
                  <div className="w-12 h-12 rounded-full bg-brand-600 flex items-center justify-center text-white font-bold text-lg">
                    {member.full_name.slice(0, 2).toUpperCase()}
                  </div>
                  <span
                    title={presence.label}
                    className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${presence.online ? 'bg-green-500' : 'bg-gray-300'}`}
                  />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-ink">{member.full_name}</h3>
                  <p className="text-sm text-ink-soft">{member.phone ?? member.email}</p>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className={`badge text-xs ${todayLogs.length > 0 ? 'bg-green-100 text-green-700' : 'bg-cream-dark text-ink-soft'}`}>
                      {todayLogs.length > 0 ? '✓ Active today' : '○ No log today'}
                    </span>
                    <span className={`badge text-xs ${presence.online ? 'bg-green-100 text-green-700' : 'bg-cream-dark text-ink-soft'}`}>
                      {presence.online ? '● Online now' : presence.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="text-center">
                  <p className="text-xl font-bold text-brand-600">{totalHoursWeek.toFixed(0)}h</p>
                  <p className="text-xs text-ink-soft">This week</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-yellow-600">{activeTasks.length}</p>
                  <p className="text-xs text-ink-soft">Open tasks</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-ink-soft">{daysActive}/7</p>
                  <p className="text-xs text-ink-soft">Days logged</p>
                </div>
              </div>

              {/* Activity Heatmap (last 7 days) */}
              <div>
                <p className="text-xs text-ink-faint mb-2">Last 7 days</p>
                <div className="flex gap-1">
                  {last7.map(date => {
                    const hours = memberLogs
                      .filter(l => l.date === date)
                      .reduce((s, l) => s + Number(l.hours || 0), 0)
                    const intensity = hours === 0 ? 'bg-cream-dark' : hours < 4 ? 'bg-brand-200' : hours < 8 ? 'bg-brand-400' : 'bg-brand-600'
                    return (
                      <div
                        key={date}
                        title={`${date}: ${hours}h`}
                        className={`flex-1 h-6 rounded ${intensity} cursor-default transition-colors`}
                      />
                    )
                  })}
                </div>
                <div className="flex justify-between text-xs text-ink-faint mt-1">
                  <span>{formatDate(last7[0]).slice(0, 6)}</span>
                  <span>Today</span>
                </div>
              </div>

              {/* Today's log */}
              {todayLogs.length > 0 && (
                <div className="mt-3 p-2 bg-green-50 rounded-lg">
                  <p className="text-xs text-green-700 font-medium">Today: {todayHours}h</p>
                  <p className="text-xs text-green-600 mt-0.5 line-clamp-2">
                    {todayLogs.map(l => l.description).join(' · ')}
                  </p>
                </div>
              )}

              {/* Active tasks */}
              {activeTasks.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-ink-faint mb-1">Active tasks:</p>
                  {activeTasks.slice(0, 3).map(t => (
                    <p key={t.id} className="text-xs text-ink-soft truncate">• {t.title}</p>
                  ))}
                  {activeTasks.length > 3 && (
                    <p className="text-xs text-ink-faint">+{activeTasks.length - 3} more</p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {team.length === 0 && (
        <div className="text-center py-16 text-ink-faint">
          <UserCheck className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p>No active team members yet.</p>
        </div>
      )}
    </div>
  )
}
