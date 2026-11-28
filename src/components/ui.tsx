import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ThemeToggle } from '../theme/ThemeToggle'

const PALETTE = ['#4f46e5', '#0284c7', '#059669', '#d97706', '#db2777', '#7c3aed']

export function Avatar({ name = '?', size = 38 }: { name?: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0
  const bg = PALETTE[Math.abs(hash) % PALETTE.length]
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: bg }}
    >
      {initials || '?'}
    </span>
  )
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <header className="appbar">
      <div className="appbar-title">
        <h2>{title}</h2>
        {subtitle && <span className="appbar-sub">{subtitle}</span>}
      </div>
      <div className="appbar-actions">
        {right}
        <ThemeToggle />
      </div>
    </header>
  )
}

export function MatchMeter({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(100, Math.round((score || 0) * 100)))
  return (
    <div className="match-meter" aria-label={`${pct}% skill match`}>
      <div className="match-track" aria-hidden="true">
        <div className="match-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="match-pct">{pct}%</span>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  hint,
  action,
}: {
  icon?: LucideIcon
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <article className="card empty-card">
      {Icon && <div className="empty-icon"><Icon size={22} /></div>}
      <h3>{title}</h3>
      {hint && <p className="muted">{hint}</p>}
      {action}
    </article>
  )
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" aria-hidden="true" />
      ))}
    </>
  )
}
