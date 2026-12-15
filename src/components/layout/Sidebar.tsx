import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  BookOpen,
  Users,
  DollarSign,
  Receipt,
  FileText,
  Bell,
  UserCheck,
  X,
  LineChart,
  Lightbulb,
  KeyRound,
  Network,
  Megaphone,
  Landmark,
  Lock,
} from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { useAuthStore, isPrivilegedRole } from '@/store/authStore'

interface NavSection {
  title: string
  items: {
    label: string
    to: string
    icon: React.ComponentType<{ className?: string }>
    badge?: string
  }[]
}

const navSections: NavSection[] = [
  {
    title: 'Operations',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Projects', to: '/projects', icon: FolderKanban },
      { label: 'Tasks', to: '/tasks', icon: CheckSquare },
      { label: 'Daily Log', to: '/daily-log', icon: BookOpen },
      { label: 'Clients', to: '/clients', icon: Users },
      { label: 'Credentials', to: '/credentials', icon: KeyRound },
    ],
  },
  {
    title: 'Financials',
    items: [
      { label: 'Performance', to: '/financial-performance', icon: LineChart, badge: 'New' },
      { label: 'Bank Statement', to: '/reconciliation', icon: Landmark },
      { label: 'Finance Overview', to: '/finance', icon: DollarSign },
      { label: 'Expenses', to: '/expenses', icon: Receipt },
      { label: 'Invoices', to: '/invoices', icon: FileText },
    ],
  },
  {
    title: 'Growth & Team',
    items: [
      { label: 'Networking', to: '/networking', icon: Network, badge: 'New' },
      { label: 'Campaigns', to: '/campaigns', icon: Megaphone, badge: 'New' },
      { label: 'Follow-Ups', to: '/follow-ups', icon: Bell },
      { label: 'Team', to: '/team', icon: UserCheck },
      { label: 'Ideas', to: '/ideas', icon: Lightbulb },
    ],
  },
]

interface Props {
  open: boolean
  onClose: () => void
}

export default function Sidebar({ open, onClose }: Props) {
  // Employees don't see money: hide the whole FINANCIALS section + Credentials.
  // (Supabase RLS blocks the underlying tables too — this is just the nav layer.)
  const user = useAuthStore((s) => s.user)
  const privileged = isPrivilegedRole(user?.role)

  const visibleSections = navSections
    .filter((section) => privileged || section.title !== 'Financials')
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => privileged || item.to !== '/credentials'),
    }))

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 animate-fade-in bg-ink/45 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r-2 border-ink/10 bg-[#fffdf6] transition-[transform,width] duration-300 ease-spring lg:static lg:translate-x-0',
          open
            ? 'translate-x-0'
            : '-translate-x-full lg:w-0 lg:min-w-0 lg:overflow-hidden lg:border-r-0'
        )}
        aria-label="Main navigation"
        aria-hidden={!open && undefined}
      >
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b-2 border-ink/10 bg-sunny/20 px-4 sm:h-20 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/logo.png"
              alt="AISE360 PVT LTD"
              className="h-10 w-10 shrink-0 rounded-xl border-2 border-ink bg-white object-contain p-0.5 shadow-pop transition-transform duration-200 hover:-rotate-6 hover:scale-105 sm:h-11 sm:w-11"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-[13px] font-extrabold leading-tight tracking-tight text-ink">
                AISE360 PVT LTD
              </p>
              <p className="mt-0.5 text-[9px] font-extrabold uppercase tracking-[0.16em] text-cobalt">
                Executive Hub
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-faint transition-colors hover:bg-ink/5 hover:text-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {visibleSections.map((section) => (
            <div key={section.title}>
              <p className="mb-1.5 select-none px-3 text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink-faint">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => {
                        if (window.innerWidth < 1024) onClose()
                      }}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-all duration-150 ease-spring',
                          isActive
                            ? 'border-ink bg-sunny text-ink shadow-pop'
                            : 'border-transparent text-ink-soft hover:translate-x-0.5 hover:border-ink/10 hover:bg-white hover:text-ink'
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={cn(
                                'h-4 w-4 shrink-0 transition-transform duration-200',
                                isActive ? 'scale-110' : 'group-hover:scale-110'
                              )}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge ? (
                            <span className="sticker sticker-pink -rotate-6">{item.badge}</span>
                          ) : (
                            <span
                              className={cn(
                                'h-1.5 w-1.5 rounded-full transition-opacity duration-200',
                                isActive
                                  ? 'bg-ink'
                                  : 'bg-cobalt opacity-0 group-hover:opacity-100'
                              )}
                            />
                          )}
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="shrink-0 space-y-2 border-t-2 border-ink/10 bg-cream-dark/50 p-3">
          <div className="flex items-center gap-2.5 rounded-xl border-2 border-ink bg-white p-2 shadow-pop">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cobalt text-[10px] font-extrabold text-white">
              {user?.full_name ? getInitials(user.full_name) : 'AS'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] font-extrabold leading-tight text-ink">
                {user?.full_name || 'AISE360'}
              </span>
              <span className="block truncate text-[9px] font-bold uppercase tracking-wide text-ink-faint">
                {user?.role ?? 'member'}
              </span>
            </span>
          </div>
          <p className="flex items-center justify-center gap-1 text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">
            <Lock className="h-2.5 w-2.5" />
            Invite-only · v1.0
          </p>
        </div>
      </aside>
    </>
  )
}
