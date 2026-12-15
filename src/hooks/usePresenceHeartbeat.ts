import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { rememberAuthProblem } from '@/lib/auth'
import { useAuthStore } from '@/store/authStore'

// Marks the logged-in member as "seen now" on load + every 3 minutes
// while the app is open. Drives the green "Active now" dots on
// Dashboard Team Today and Team Overview.
const HEARTBEAT_MS = 3 * 60 * 1000
const MIN_EVENT_GAP_MS = 15 * 1000

export function usePresenceHeartbeat() {
  const userId = useAuthStore((s) => s.user?.id)

  useEffect(() => {
    if (!userId) return
    let stopped = false
    let lastBeatAt = 0

    const beat = async (force = false) => {
      const nowMs = Date.now()
      if (!force && nowMs - lastBeatAt < MIN_EVENT_GAP_MS) return
      lastBeatAt = nowMs

      try {
        const nowIso = new Date(nowMs).toISOString()
        const { data, error } = await supabase
          .from('profiles')
          .update({ last_seen_at: nowIso })
          .eq('id', userId)
          .select('is_active')
          .maybeSingle()

        if (stopped || error) return

        // If access was revoked or the profile was removed while a tab was open,
        // sign out immediately instead of keeping stale access.
        if (!data || data.is_active === false) {
          const email = useAuthStore.getState().user?.email ?? undefined
          rememberAuthProblem(data ? 'inactive' : 'not_invited', email)
          await useAuthStore.getState().signOut()
          return
        }

        const current = useAuthStore.getState().user
        if (current?.id === userId) {
          useAuthStore.getState().setUser({ ...current, last_seen_at: nowIso })
        }
      } catch {
        // best-effort; never break the app over presence
      }
    }

    void beat(true)
    const timer = setInterval(() => {
      if (!stopped) void beat(true)
    }, HEARTBEAT_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !stopped) void beat(false)
    }
    const onFocusOrOnline = () => {
      if (!stopped) void beat(false)
    }

    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onFocusOrOnline)
    window.addEventListener('online', onFocusOrOnline)

    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onFocusOrOnline)
      window.removeEventListener('online', onFocusOrOnline)
    }
  }, [userId])
}
