import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { FiAlertCircle, FiAlertTriangle, FiCheckCircle, FiInfo, FiX } from 'react-icons/fi'

type ToastType = 'success' | 'error' | 'warning' | 'info'

interface ToastItem {
  id: number
  type: ToastType
  message: string
}

interface ToastContextValue {
  notify: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const styles: Record<ToastType, string> = {
  success: 'border-success/30 bg-white text-dark dark:bg-gray-dark dark:text-white',
  error: 'border-danger/30 bg-white text-dark dark:bg-gray-dark dark:text-white',
  warning: 'border-warning/30 bg-white text-dark dark:bg-gray-dark dark:text-white',
  info: 'border-primary/30 bg-white text-dark dark:bg-gray-dark dark:text-white',
}

const iconStyles: Record<ToastType, string> = {
  success: 'bg-success/10 text-success',
  error: 'bg-danger/10 text-danger',
  warning: 'bg-warning/10 text-warning',
  info: 'bg-primary/10 text-primary',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const counter = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, type: ToastType = 'success') => {
      counter.current += 1
      const id = counter.current
      setToasts((current) => [...current, { id, type, message }])
      window.setTimeout(() => dismiss(id), 4200)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto reveal flex items-start gap-3 border p-4 shadow-card-hover ${styles[toast.type]}`}
          >
            <span
              className={`flex h-9 w-9 flex-shrink-0 items-center justify-center ${iconStyles[toast.type]}`}
            >
              {toast.type === 'success' && <FiCheckCircle className="h-4 w-4" />}
              {toast.type === 'error' && <FiAlertCircle className="h-4 w-4" />}
              {toast.type === 'warning' && <FiAlertTriangle className="h-4 w-4" />}
              {toast.type === 'info' && <FiInfo className="h-4 w-4" />}
            </span>
            <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="text-body transition-colors hover:text-dark dark:hover:text-white"
              aria-label="Fermer la notification"
            >
              <FiX className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast doit être utilisé dans ToastProvider')
  return context
}
