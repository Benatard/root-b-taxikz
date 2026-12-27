import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'
import { FiInbox } from 'react-icons/fi'

interface EmptyStateProps {
  icon?: IconType
  title: string
  description?: string
  action?: ReactNode
}

export default function EmptyState({
  icon: Icon = FiInbox,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center border border-primary/25 bg-primary/[0.08] text-primary shadow-[0_0_24px_rgba(74,108,247,0.15)] dark:text-primary-light">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-4 text-[15px] font-semibold text-black dark:text-white">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-body dark:text-body-dark">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
