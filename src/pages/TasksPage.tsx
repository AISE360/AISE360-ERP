import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, CheckSquare, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatDate, getPriorityColor, getStatusColor, getInitials } from '@/lib/utils'
import type { Task } from '@/types'
import TaskModal from '@/components/tasks/TaskModal'
import PageHeader from '@/components/ui/PageHeader'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'

type ProjectOption = { id: string; name: string }

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'todo', label: 'Todo' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'testing', label: 'Testing' },
  { value: 'done', label: 'Done' },
]

function isOverdue(dueDate?: string | null) {
  if (!dueDate) return false
  const due = new Date(dueDate)
  due.setHours(0, 0, 0, 0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return due.getTime() < today.getTime()
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [projectFilter, setProjectFilter] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [editTask, setEditTask] = useState<Task | undefined>()
  const [loading, setLoading] = useState(true)

  const load = async () => {
    const [{ data: t }, { data: p }] = await Promise.all([
      supabase
        .from('tasks')
        .select('*, assignee:profiles(*), project:projects(name)')
        .order('created_at', { ascending: false }),
      supabase.from('projects').select('id, name').eq('status', 'active'),
    ])
    setTasks((t as any) ?? [])
    setProjects(p ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(
    () =>
      tasks.filter((task) => {
        const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase())
        const matchesStatus = statusFilter === 'all' || task.status === statusFilter
        const matchesProject = projectFilter === 'all' || task.project_id === projectFilter
        return matchesSearch && matchesStatus && matchesProject
      }),
    [tasks, search, statusFilter, projectFilter]
  )

  const counts = useMemo(
    () => ({
      open: tasks.filter((t) => t.status !== 'done').length,
      done: tasks.filter((t) => t.status === 'done').length,
    }),
    [tasks]
  )

  const deleteTask = async (id: string) => {
    if (!confirm('Delete this task?')) return
    await supabase.from('tasks').delete().eq('id', id)
    load()
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow={`${counts.open} open · ${counts.done} done`}
        title="Tasks"
        subtitle="Everything in flight, who owns it and when it is due."
        actions={
          <button
            onClick={() => {
              setEditTask(undefined)
              setShowModal(true)
            }}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Plus className="h-4 w-4" />
            New task
          </button>
        }
      />

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="relative w-full xl:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            className="input py-2.5 pl-9"
            placeholder="Search tasks…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search tasks"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <select
            className="input w-auto py-2"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            aria-label="Filter by project"
          >
            <option value="all">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="table-shell p-4">
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4">
                <Skeleton className="h-9 flex-1" />
                <Skeleton className="h-9 w-28" />
                <Skeleton className="h-9 w-20" />
              </div>
            ))}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={tasks.length === 0 ? 'No tasks yet' : 'No tasks match this view'}
          hint={
            tasks.length === 0
              ? 'Add the first task so the team can see what needs doing.'
              : 'Clear the filters or search for something else.'
          }
          action={
            tasks.length === 0 ? (
              <button onClick={() => setShowModal(true)} className="btn-primary text-sm">
                New task
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="table-shell overflow-x-auto">
          <table className="data-table min-w-[820px]">
            <thead>
              <tr>
                {['Task', 'Project', 'Assignee', 'Priority', 'Status', 'Due', ''].map((heading) => (
                  <th key={heading}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => {
                const assignee = (task as any).assignee as { full_name?: string } | null
                const projectName = (task as any).project?.name as string | undefined
                const overdue = isOverdue(task.due_date) && task.status !== 'done'
                return (
                  <tr key={task.id}>
                    <td className="max-w-[22rem]">
                      <p className="truncate text-[13px] font-extrabold text-ink">{task.title}</p>
                      {task.description && (
                        <p className="truncate text-[11px] font-semibold text-ink-faint">
                          {task.description}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-xs font-semibold text-ink-soft">
                      {projectName ?? '—'}
                    </td>
                    <td>
                      {assignee?.full_name ? (
                        <span className="flex items-center gap-2">
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100 text-[9px] font-extrabold text-cobalt">
                            {getInitials(assignee.full_name)}
                          </span>
                          <span className="whitespace-nowrap text-xs font-semibold text-ink-soft">
                            {assignee.full_name}
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-ink-faint">Unassigned</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge text-[9px] uppercase ${getPriorityColor(task.priority)}`}>
                        {task.priority}
                      </span>
                    </td>
                    <td>
                      <span className={`badge text-[9px] uppercase ${getStatusColor(task.status)}`}>
                        {task.status}
                      </span>
                    </td>
                    <td
                      className={`whitespace-nowrap text-xs font-bold ${
                        overdue ? 'text-red-600' : 'text-ink-soft'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 opacity-60" />
                        {task.due_date ? formatDate(task.due_date) : '—'}
                        {overdue && (
                          <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase">
                            late
                          </span>
                        )}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setEditTask(task)
                            setShowModal(true)
                          }}
                          className="rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-white hover:text-cobalt"
                          title="Edit task"
                          aria-label={`Edit ${task.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => deleteTask(task.id)}
                          className="rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-white hover:text-red-600"
                          title="Delete task"
                          aria-label={`Delete ${task.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <TaskModal
          projectId={projectFilter !== 'all' ? projectFilter : (projects[0]?.id ?? '')}
          task={editTask}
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
