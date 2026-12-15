import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, LogOut, Menu, PanelLeftClose, Sparkles, UserRound } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { cn, getInitials } from '@/lib/utils'
import { getPresence } from '@/lib/presence'

interface Props {
  onMenuClick: () => void
}

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/projects': 'Projects',
  '/tasks': 'Tasks',
  '/daily-log': 'Daily Log',
  '/clients': 'Clients',
  '/credentials': 'Credentials',
  '/financial-performance': 'Performance',
  '/reconciliation': 'Bank Statement',
  '/finance': 'Finance Overview',
  '/expenses': 'Expenses',
  '/invoices': 'Invoices',
  '/networking': 'Networking',
  '/campaigns': 'Campaigns',
  '/follow-ups': 'Follow-Ups',
  '/team': 'Team',
  '/ideas': 'Ideas',
  '/bni': 'Networking',
}

function titleFor(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname]
  const match = Object.keys(PAGE_TITLES)
    .filter((path) => path !== '/dashboard' && pathname.startsWith(path))
    .sort((a, b) => b.length - a.length)[0]
  return match ? PAGE_TITLES[match] : 'Overview'
}

export default function Header({ onMenuClick }: Props) {
  const { user, signOut } = useAuthStore()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const menuRef = useRef<HTMLDivElement>(null)

  const pageTitle = useMemo(() => titleFor(location.pathname), [location.pathname])
  const presence = getPresence(user?.last_seen_at ?? new Date().toISOString(), now.getTime())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b-2 border-ink/10 bg-[#fffdf6]/85 px-3 backdrop-blur-md sm:h-20 sm:px-5 lg:px-7">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          onClick={onMenuClick}
          className="group grid h-10 w-10 place-items-center rounded-xl border-2 border-transparent text-ink-soft transition-all duration-150 hover:border-ink/10 hover:bg-white hover:text-ink active:scale-95"
          title="Toggle navigation"
          aria-label="Toggle navigation"
        >
          <Menu className="h-5 w-5 transition-transform duration-300 group-hover:-rotate-12" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-faint">
            <Link to="/dashboard" className="transition-colors hover:text-cobalt">
              AISE360
            </Link>
            <span className="text-ink/20">/</span>
            <span className="truncate">Workspace</span>
          </div>
          <h1 className="truncate font-display text-base font-extrabold leading-tight tracking-tight text-ink sm:text-lg">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <span className="hidden items-center gap-2 rounded-full border border-ink/10 bg-white/70 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-ink-soft xl:flex">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-mint" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-mint" />
          </span>
          Live · {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </span>

        <Link
          to="/ideas"
          className="hidden items-center gap-1.5 rounded-full border border-ink/10 bg-white/70 px-3 py-1.5 text-[11px] font-extrabold text-ink-soft transition-all duration-150 hover:-translate-y-0.5 hover:border-ink/25 hover:text-ink md:flex"
        >
          <Sparkles className="h-3.5 w-3.5 text-cobalt" />
          Quick idea
        </Link>

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="group flex items-center gap-2 rounded-full border-2 border-ink bg-white py-1 pl-1 pr-2 shadow-pop transition-all duration-150 ease-spring hover:-translate-y-0.5 hover:shadow-card active:translate-y-0 active:shadow-none sm:pr-3"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cobalt text-[11px] font-extrabold text-white">
              {user?.full_name ? getInitials(user.full_name) : <UserRound className="h-4 w-4" />}
            </span>
            <span className="hidden max-w-[9rem] text-left sm:block">
              <span className="block truncate text-[11px] font-extrabold leading-tight text-ink">
                {user?.full_name || 'Member'}
              </span>
              <span className="block text-[9px] font-extrabold uppercase tracking-wide text-ink-faint">
                {user?.role || 'member'}
              </span>
            </span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 text-ink-faint transition-transform duration-200',
                menuOpen && 'rotate-180'
              )}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+10px)] w-64 animate-scale-in overflow-hidden rounded-2xl border-2 border-ink bg-white shadow-card"
            >
              <div className="border-b border-ink/10 bg-cream-dark/50 px-4 py-3">
                <p className="truncate text-sm font-extrabold leading-tight text-ink">
                  {user?.full_name || 'Member'}
                </p>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-ink-faint">
                  {user?.email ?? user?.phone ?? 'No email on file'}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="sticker sticker-blue">{user?.role ?? 'member'}</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-ink-faint">
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        presence.online ? 'bg-mint' : 'bg-ink/25'
                      )}
                    />
                    {presence.online ? 'Online now' : presence.label}
                  </span>
                </div>
              </div>

              <div className="p-1.5">
                <Link
                  to="/team"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-ink-soft transition-colors hover:bg-cream-dark/70 hover:text-ink"
                  role="menuitem"
                >
                  <UserRound className="h-4 w-4" />
                  Team &amp; activity
                </Link>
                <button
                  role="menuitem"
                  disabled={signingOut}
                  onClick={async () => {
                    setSigningOut(true)
                    setMenuOpen(false)
                    try {
                      await signOut()
                    } finally {
                      setSigningOut(false)
                    }
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 border-t border-ink/10 px-4 py-2 text-[9px] font-bold uppercase tracking-[0.12em] text-ink-faint">
                <PanelLeftClose className="h-3 w-3" />
                AISE360 Executive Hub
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
