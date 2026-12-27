import { FiLogOut, FiUser, FiX } from 'react-icons/fi'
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
        className={`fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r border-white/[0.06] bg-[#13171F] transition-transform duration-300 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 flex-shrink-0 items-center justify-between border-b border-white/[0.06] px-5">
          <NavLink to="/app" className="flex items-center" onClick={onClose}>
            <img src="/logo-dark.png" alt="Root Taxikz, agence de transport" className="h-10 w-auto" />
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

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
          {sections.map((section) => (
            <div key={section.label}>
              <p className="mb-1.5 px-3 font-mono text-[11px] lowercase text-white/30">
                <span className="text-primary/70">//</span> {section.label}
              </p>
              <div className="space-y-0.5">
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

        <div className="flex-shrink-0 border-t border-white/[0.06] p-3">
          <NavLink
            to="/app/mon-compte"
            onClick={onClose}
            className="flex items-center gap-3 border border-white/[0.06] bg-white/[0.02] p-2.5 transition-colors hover:border-white/10 hover:bg-white/[0.05]"
          >
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-primary font-mono text-xs font-semibold text-white">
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
          <p className="mt-2 px-3 font-mono text-[10px] text-white/25">
            {db.company.name.toLowerCase()} · v1.0
          </p>
        </div>
      </aside>
    </>
  )
}
