import type { IconType } from 'react-icons'

interface StatCardProps {
  label: string
  value: string
  icon: IconType
  hint?: string
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'
}

const tones = {
  primary: 'border-primary/20 bg-primary/[0.08] text-primary dark:text-primary-light',
  success: 'border-success/20 bg-success/[0.08] text-success',
  warning: 'border-warning/20 bg-warning/[0.08] text-warning',
  danger: 'border-danger/20 bg-danger/[0.08] text-danger',
  info: 'border-info/20 bg-info/[0.08] text-info',
  neutral: 'border-stroke bg-gray2 text-dark dark:border-[#353E4D] dark:bg-white/[0.04] dark:text-white',
}

export default function StatCard({ label, value, icon: Icon, hint, tone = 'primary' }: StatCardProps) {
  return (
    <div className="card-root group min-w-0 p-4 hover:bg-gray2/60 dark:hover:bg-white/[0.015] sm:p-5">
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-medium uppercase leading-snug tracking-wider text-body dark:text-body-dark sm:text-[11px]">
            {label}
          </p>
          <p className="stat-value mt-2 truncate text-lg sm:text-2xl" title={value}>
            {value}
          </p>
          {hint && <p className="mt-1.5 line-clamp-2 text-[11px] text-body dark:text-body-dark sm:text-xs">{hint}</p>}
        </div>
        <span
          className={`hidden h-9 w-9 flex-shrink-0 border items-center justify-center sm:flex ${tones[tone]}`}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
    </div>
  )
}
