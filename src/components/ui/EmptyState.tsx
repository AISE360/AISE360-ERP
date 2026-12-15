import type { ComponentType, ReactNode } from 'react'

interface Props {
  icon?: ComponentType<{ className?: string }>
  title: string
  hint?: string
  action?: ReactNode
  className?: string
}

/** Empty state used by lists, tables and grids. */
export default function EmptyState({ icon: Icon, title, hint, action, className }: Props) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink/15 bg-white/50 px-6 py-12 text-center ${className ?? ''}`}
    >
      {Icon && (
        <span className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-ink/10 bg-cream-dark text-ink-faint">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <p className="mt-3 text-sm font-extrabold text-ink">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-xs font-semibold text-ink-faint">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
