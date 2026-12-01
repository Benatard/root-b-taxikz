import { FiLogOut, FiTruck, FiUser, FiX } from 'react-icons/fi'
import { NavLink, useNavigate } from 'react-router-dom'
import { useData } from '../../app/DataProvider'
import { getNavSectionsForRole } from '../../config/navigation'
import { initials } from '../../lib/format'

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { db, currentUser, logout } = useData()
  const navigate = useNavigate()
  const sections = currentUser ? getNavSectionsForRole(currentUser.role) : []

  const handleLogout = () => {
    logout()
    onClose()
    navigate('/connexion', { replace: true })
  }

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Fermer le menu"
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col bg-[#121723] transition-transform duration-300 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-20 flex-shrink-0 items-center justify-between border-b border-white/5 px-6">
          <NavLink to="/app" className="flex items-center gap-3" onClick={onClose}>
            <span className="flex h-10 w-10 items-center justify-center bg-primary text-white shadow-btn">
              <FiTruck className="h-5 w-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-extrabold tracking-tight text-white">
                ROOT-TAXIKZ
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-primary-light">
                Agence de transport
              </span>
            </span>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="text-body-dark transition-colors hover:text-white lg:hidden"
            aria-label="Fermer"
          >
            <FiX className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {sections.map((section) => (
            <div key={section.label}>
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/30">
                {section.label}
              </p>
              <div className="space-y-1">
                {section.items.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={onClose}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon className="h-[18px] w-[18px] flex-shrink-0" />
                    <span className="truncate">{label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="flex-shrink-0 border-t border-white/5 p-4">
          <NavLink
            to="/app/mon-compte"
            onClick={onClose}
            className="flex items-center gap-3 bg-white/5 p-3 transition-colors hover:bg-white/10"
          >
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-primary text-sm font-bold text-white">
              {currentUser ? initials(currentUser.name) : '?'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {currentUser?.name ?? 'Session expirée'}
              </p>
              <p className="truncate text-[11px] text-body-dark">{currentUser?.role ?? '—'}</p>
            </div>
            <FiUser className="h-4 w-4 flex-shrink-0 text-body-dark" />
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 flex w-full items-center gap-2 px-3 py-2 text-xs font-semibold text-body-dark transition-colors hover:bg-white/5 hover:text-white"
          >
            <FiLogOut className="h-3.5 w-3.5" />
            Se déconnecter
          </button>
          <p className="mt-3 px-1 text-[10px] uppercase tracking-widest text-white/25">
            {db.company.name} · v1.0
          </p>
        </div>
      </aside>
    </>
  )
}
