import type { ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow: string
  title: string
  subtitle?: string
  actions?: ReactNode
}

export default function PageHeader({ eyebrow, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-stroke pb-6 dark:border-[#353E4D] md:flex-row md:items-end md:justify-between">
      <div>
        <span className="eyebrow-root">{eyebrow}</span>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.025em] text-black dark:text-white sm:text-[30px] sm:leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 max-w-2xl text-sm text-body dark:text-body-dark">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 md:justify-end">{actions}</div>}
    </div>
  )
}
