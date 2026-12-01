import { useEffect, useState } from 'react'
import {
  FiBell,
  FiChevronDown,
  FiCreditCard,
  FiLogOut,
  FiMenu,
  FiMoon,
  FiSettings,
  FiSun,
  FiUser,
} from 'react-icons/fi'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useData } from '../../app/DataProvider'
import { useTheme } from '../../app/ThemeProvider'
import { getNavItemsForRole } from '../../config/navigation'
import { can, canAccessModule } from '../../lib/permissions'
import { getNotifications } from '../../lib/domain'
import { formatLongDate } from '../../lib/format'
import { Badge } from '../ui/StatusBadge'

interface TopbarProps {
  onMenu: () => void
}

export default function Topbar({ onMenu }: TopbarProps) {
  const { db, currentUser, logout } = useData()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)

  const role = currentUser?.role
  const navItems = role ? getNavItemsForRole(role) : []
  const page = navItems.find((item) => item.to === location.pathname)
  const pageLabel =
    location.pathname === '/app/mon-compte'
      ? 'Mon compte'
      : page
        ? page.label
        : 'Root-Taxikz'

  const canRecordPayment = role ? can(role, 'payments.record') : false
  const canSeeNotifications = role ? canAccessModule(role, 'notifications') : false
  const canManageSettings = role ? canAccessModule(role, 'settings') : false

  const alertScope =
    currentUser?.role === 'Chauffeur' ? currentUser.driverId ?? '__no_driver__' : undefined
  const alerts = getNotifications(db, alertScope)
  const visibleAlerts = alerts.slice(0, 5)

  useEffect(() => {
    setAlertsOpen(false)
    setUserOpen(false)
  }, [location.pathname])

  const handleLogout = () => {
    setUserOpen(false)
    logout()
    navigate('/connexion', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 border-b border-stroke/70 bg-white/90 backdrop-blur-md dark:border-[#2C303B] dark:bg-[#1A1F29]/90">
      <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button type="button" onClick={onMenu} className="btn-icon lg:hidden" aria-label="Menu">
          <FiMenu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-black dark:text-white sm:text-base">
            {pageLabel}
          </p>
          <p className="hidden text-[11px] text-body dark:text-body-dark sm:block">
            {db.company.name} · {formatLongDate(new Date())}
          </p>
        </div>

        {canRecordPayment && (
          <Link to="/app/versements?new=1" className="btn-primary-root hidden px-4 py-2 md:inline-flex">
            <FiCreditCard className="h-4 w-4" />
            Nouveau versement
          </Link>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="btn-icon"
          aria-label="Basculer le thème"
        >
          {theme === 'dark' ? <FiSun className="h-4 w-4" /> : <FiMoon className="h-4 w-4" />}
        </button>

        {canSeeNotifications && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setAlertsOpen((value) => !value)
                setUserOpen(false)
              }}
              className="btn-icon relative"
              aria-label="Notifications"
            >
              <FiBell className="h-4 w-4" />
              {alerts.length > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center bg-danger px-1 text-[9px] font-bold text-white">
                  {alerts.length}
                </span>
              )}
            </button>

            {alertsOpen && (
              <div className="reveal absolute right-0 top-12 w-[min(22rem,calc(100vw-2rem))] border border-stroke bg-white shadow-card-hover dark:border-[#2C303B] dark:bg-gray-dark">
                <div className="flex items-center justify-between border-b border-stroke/70 px-4 py-3 dark:border-[#2C303B]">
                  <p className="text-sm font-bold text-black dark:text-white">Notifications</p>
                  <Badge tone={alerts.length ? 'danger' : 'success'}>{alerts.length}</Badge>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {visibleAlerts.length === 0 && (
                    <p className="px-4 py-6 text-center text-sm text-body dark:text-body-dark">
                      Aucune alerte. Tout est à jour.
                    </p>
                  )}
                  {visibleAlerts.map((alert) => (
                    <Link
                      key={alert.id}
                      to={alert.link}
                      className="block border-b border-stroke/60 px-4 py-3 transition-colors hover:bg-primary/5 dark:border-[#2C303B]"
                    >
                      <p className="text-sm font-semibold text-dark dark:text-white">
                        {alert.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-body dark:text-body-dark">
                        {alert.message}
                      </p>
                    </Link>
                  ))}
                </div>
                <Link
                  to="/app/notifications"
                  className="block px-4 py-3 text-center text-xs font-semibold text-primary hover:bg-primary/5"
                >
                  Voir toutes les notifications
                </Link>
              </div>
            )}
          </div>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setUserOpen((value) => !value)
              setAlertsOpen(false)
            }}
            className="flex items-center gap-2 border border-stroke bg-white px-2 py-1.5 transition-colors hover:border-primary dark:border-[#2C303B] dark:bg-[#242A36]"
          >
            <span className="flex h-8 w-8 items-center justify-center bg-primary/10 text-primary">
              <FiUser className="h-4 w-4" />
            </span>
            <span className="hidden text-left lg:block">
              <span className="block max-w-[110px] truncate text-xs font-bold text-dark dark:text-white">
                {currentUser?.name ?? '—'}
              </span>
              <span className="block text-[10px] text-body dark:text-body-dark">
                {currentUser?.role ?? '—'}
              </span>
            </span>
            <FiChevronDown className="hidden h-3.5 w-3.5 text-body lg:block" />
          </button>

          {userOpen && (
            <div className="reveal absolute right-0 top-12 w-[min(18rem,calc(100vw-2rem))] border border-stroke bg-white shadow-card-hover dark:border-[#2C303B] dark:bg-gray-dark">
              <div className="border-b border-stroke/70 px-4 py-3 dark:border-[#2C303B]">
                <p className="truncate text-sm font-bold text-dark dark:text-white">
                  {currentUser?.name ?? '—'}
                </p>
                <p className="truncate text-[11px] text-body dark:text-body-dark">
                  {currentUser?.email ?? '—'}
                </p>
                <span className="badge-root mt-2 bg-primary/10 text-primary">
                  {currentUser?.role ?? '—'}
                </span>
              </div>
              <Link
                to="/app/mon-compte"
                className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-dark transition-colors hover:bg-primary/5 dark:text-white"
              >
                <FiUser className="h-4 w-4 text-body" />
                Mon compte
              </Link>
              {canManageSettings && (
                <Link
                  to="/app/parametres"
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-dark transition-colors hover:bg-primary/5 dark:text-white"
                >
                  <FiSettings className="h-4 w-4 text-body" />
                  Paramètres
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 border-t border-stroke/70 px-4 py-3 text-sm font-medium text-danger transition-colors hover:bg-danger/5 dark:border-[#2C303B]"
              >
                <FiLogOut className="h-4 w-4" />
                Se déconnecter
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
