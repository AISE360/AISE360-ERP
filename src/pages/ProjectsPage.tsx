import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, FolderKanban, Plus, Search } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatCurrency, formatDate, getPriorityColor, getStatusColor } from '@/lib/utils'
import type { Client, Project } from '@/types'
import { useIsPrivileged } from '@/store/authStore'
import ProjectModal from '@/components/projects/ProjectModal'
import PageHeader from '@/components/ui/PageHeader'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'on-hold', label: 'On hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

function ProjectCardSkeleton() {
  return (
    <div className="card card-flat p-5">
      <div className="flex items-start gap-3">
        <Skeleton className="h-9 w-9 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-2/3" />
          <Skeleton className="h-2.5 w-1/3" />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
      </div>
    </div>
  )
}

export default function ProjectsPage() {
  const privileged = useIsPrivileged()
  const [projects, setProjects] = useState<Project[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    const [{ data: proj }, { data: cli }] = await Promise.all([
      supabase.from('projects').select('*, client:clients(*)').order('created_at', { ascending: false }),
      supabase.from('clients').select('*').order('company_name'),
    ])
    setProjects((proj as any) ?? [])
    setClients(cli ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(
    () =>
      projects.filter((project) => {
        const name = project.name ?? (project as any).title ?? ''
        const matchesSearch =
          name.toLowerCase().includes(search.toLowerCase()) ||
          ((project.client as Client | undefined)?.company_name ?? '')
            .toLowerCase()
            .includes(search.toLowerCase())
        const matchesStatus = statusFilter === 'all' || project.status === statusFilter
        return matchesSearch && matchesStatus
      }),
    [projects, search, statusFilter]
  )

  const counts = useMemo(
    () => ({
      active: projects.filter((p) => p.status === 'active').length,
      done: projects.filter((p) => p.status === 'completed').length,
    }),
    [projects]
  )

  return (
    <div className="mx-auto max-w-7xl space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow={`${projects.length} projects · ${counts.active} active · ${counts.done} delivered`}
        title="Projects"
        subtitle="Every client engagement, budget and deadline in one view."
        actions={
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2 text-sm">
            <Plus className="h-4 w-4" />
            New project
          </button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            className="input py-2.5 pl-9"
            placeholder="Search projects or clients…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search projects"
          />
        </div>
        <div className="seg no-scrollbar overflow-x-auto">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              onClick={() => setStatusFilter(filter.value)}
              className={`seg-btn whitespace-nowrap ${statusFilter === filter.value ? 'seg-btn-active' : ''}`}
              aria-pressed={statusFilter === filter.value}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <ProjectCardSkeleton key={index} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={projects.length === 0 ? 'No projects yet' : 'Nothing matches that filter'}
          hint={
            projects.length === 0
              ? 'Create the first project to start tracking budget, deadlines and progress.'
              : 'Try a different search or switch the status filter.'
          }
          action={
            projects.length === 0 ? (
              <button onClick={() => setShowModal(true)} className="btn-primary text-sm">
                New project
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project, index) => {
            const remaining = (project.budget ?? 0) - (project.upfront_received ?? 0)
            return (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="group animate-rise-in"
                style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
              >
                <div className="card flex h-full flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-brand-50 text-cobalt">
                        <FolderKanban className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-extrabold leading-tight text-ink">
                          {project.name ?? (project as any).title}
                        </h3>
                        <p className="truncate text-[11px] font-semibold text-ink-faint">
                          {(project.client as Client | undefined)?.company_name ?? 'No client linked'}
                        </p>
                      </div>
                    </div>
                    <span className={`badge shrink-0 text-[9px] uppercase ${getStatusColor(project.status)}`}>
                      {project.status}
                    </span>
                  </div>

                  {project.description && (
                    <p className="mt-3 line-clamp-2 text-xs font-semibold leading-relaxed text-ink-soft">
                      {project.description}
                    </p>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {privileged ? (
                      <>
                        <div className="surface-muted px-2.5 py-1.5">
                          <p className="text-[9px] font-extrabold uppercase tracking-wide text-ink-faint">
                            Budget
                          </p>
                          <p className="text-xs font-extrabold text-ink">
                            {formatCurrency(project.budget ?? 0)}
                          </p>
                        </div>
                        <div className="surface-muted px-2.5 py-1.5">
                          <p className="text-[9px] font-extrabold uppercase tracking-wide text-ink-faint">
                            Received
                          </p>
                          <p className="text-xs font-extrabold text-emerald-700">
                            {formatCurrency(project.upfront_received ?? 0)}
                          </p>
                        </div>
                        <div className="surface-muted px-2.5 py-1.5">
                          <p className="text-[9px] font-extrabold uppercase tracking-wide text-ink-faint">
                            Pending
                          </p>
                          <p
                            className={`text-xs font-extrabold ${
                              remaining > 0 ? 'text-amber-700' : 'text-ink-faint'
                            }`}
                          >
                            {formatCurrency(remaining)}
                          </p>
                        </div>
                      </>
                    ) : null}
                    <div className="surface-muted px-2.5 py-1.5">
                      <p className="text-[9px] font-extrabold uppercase tracking-wide text-ink-faint">
                        Deadline
                      </p>
                      <p className="flex items-center gap-1 text-xs font-extrabold text-ink">
                        <CalendarDays className="h-3 w-3 shrink-0 text-ink-faint" />
                        {project.deadline ? formatDate(project.deadline) : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                    <span className={`badge text-[9px] uppercase ${getPriorityColor(project.priority)}`}>
                      {project.priority} priority
                    </span>
                    {project.progress !== undefined && (
                      <div className="flex flex-1 items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                          <div
                            className="h-full rounded-full bg-cobalt transition-[width] duration-700 ease-spring"
                            style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-extrabold text-ink-soft">
                          {project.progress}%
                        </span>
                      </div>
                    )}
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink/30 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-cobalt" />
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {showModal && (
        <ProjectModal
          clients={clients}
          onClose={() => setShowModal(false)}
          onSaved={() => {
            setShowModal(false)
            load()
          }}
        />
      )}
    </div>
  )
}
