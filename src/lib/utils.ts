import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date))
}

/** Local calendar date in YYYY-MM-DD (avoids UTC day shift around midnight). */
export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Ordered YYYY-MM-DD keys for the last `count` local days ending today. */
export function getLastLocalDateKeys(count: number, now: Date = new Date()): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now)
    d.setDate(d.getDate() - (count - 1 - i))
    return toLocalDateKey(d)
  })
}

export function getDaysOverdue(dueDate: string): number {
  const due = new Date(dueDate)
  const today = new Date()
  const diff = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24))
  return diff > 0 ? diff : 0
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    active: 'bg-mint-soft text-emerald-800',
    completed: 'bg-brand-100 text-brand-700',
    'on-hold': 'bg-sunny-soft text-amber-800',
    cancelled: 'bg-red-100 text-red-700',
    todo: 'bg-cream-dark text-ink-soft',
    'in-progress': 'bg-brand-100 text-brand-700',
    testing: 'bg-purple-100 text-purple-700',
    done: 'bg-mint-soft text-emerald-800',
    won: 'bg-mint-soft text-emerald-800',
    lost: 'bg-red-100 text-red-700',
    lead: 'bg-cream-dark text-ink-soft',
    qualified: 'bg-brand-100 text-brand-700',
    proposal: 'bg-sunny-soft text-amber-800',
    negotiation: 'bg-orange-100 text-orange-700',
  }
  return map[status?.toLowerCase()] ?? 'bg-cream-dark text-ink-soft'
}

export function getPriorityColor(priority: string): string {
  const map: Record<string, string> = {
    low: 'bg-cream-dark text-ink-soft',
    medium: 'bg-sunny-soft text-amber-800',
    high: 'bg-red-100 text-red-700',
  }
  return map[priority?.toLowerCase()] ?? 'bg-cream-dark text-ink-soft'
}
