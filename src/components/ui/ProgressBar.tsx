interface ProgressBarProps {
  value: number
  max: number
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

const tones = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
}

export default function ProgressBar({ value, max, tone = 'primary' }: ProgressBarProps) {
  const percentage = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div className="h-1.5 w-full overflow-hidden bg-black/5 dark:bg-white/10">
      <div
        className={`h-full transition-all duration-500 ${tones[tone]}`}
        style={{ width: `${percentage}%` }}
      />
    </div>
  )
}
