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
      <span className="flex h-14 w-14 items-center justify-center bg-primary/10 text-primary">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="mt-4 text-base font-bold text-black dark:text-white">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-body dark:text-body-dark">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
