import type { IconType } from 'react-icons'

interface StatCardProps {
  label: string
  value: string
  icon: IconType
  hint?: string
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'
}

const tones = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  info: 'bg-info/10 text-info',
  neutral: 'bg-black/5 text-dark dark:bg-white/10 dark:text-white',
}

export default function StatCard({ label, value, icon: Icon, hint, tone = 'primary' }: StatCardProps) {
  return (
    <div className="card-root group p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-widest text-body dark:text-body-dark">
            {label}
          </p>
          <p className="stat-value mt-2 truncate">{value}</p>
          {hint && <p className="mt-1.5 text-xs text-body dark:text-body-dark">{hint}</p>}
        </div>
        <span className={`flex h-11 w-11 flex-shrink-0 items-center justify-center ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  )
}
