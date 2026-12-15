import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { usePresenceHeartbeat } from '@/hooks/usePresenceHeartbeat'
import { RowsSkeleton, Skeleton, StatSkeleton } from '@/components/ui/Skeleton'

function PageLoader() {
  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <StatSkeleton key={index} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="card p-5">
            <Skeleton className="mb-4 h-4 w-32" />
            <RowsSkeleton rows={4} />
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AppLayout() {
  // Desktop: sidebar docked. Mobile: closed until the menu button is tapped.
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 1024
  )
  const location = useLocation()
  usePresenceHeartbeat()

  useEffect(() => {
    // Close the drawer after navigating on small screens.
    if (window.innerWidth < 1024) setSidebarOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="relative flex h-screen overflow-hidden bg-cream">
      {/* Soft brand glow behind the content */}
      <div
        className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sunny/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-cobalt/10 blur-3xl"
        aria-hidden="true"
      />

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header onMenuClick={() => setSidebarOpen((open) => !open)} />
        <main
          key={location.pathname}
          className="animate-page-in flex-1 overflow-y-auto overscroll-contain p-4 pb-8 sm:p-6 lg:p-8"
        >
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
