import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useData } from '../../app/DataProvider'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function AppLayout() {
  const { isSyncing, syncError, clearSyncError } = useData()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setSidebarOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="min-h-screen bg-[#f6f7fb] dark:bg-[#121723]">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[268px]">
        <Topbar onMenu={() => setSidebarOpen(true)} />
        <main className="page-container py-6 pb-16">
          {syncError && (
            <div className="mb-4 flex flex-wrap items-center gap-3 border border-danger/30 bg-danger/5 px-4 py-3 text-xs text-danger">
              <span className="font-semibold">Synchronisation Forge impossible.</span>
              <span>{syncError}</span>
              <button type="button" onClick={clearSyncError} className="ml-auto font-semibold underline">
                Masquer
              </button>
            </div>
          )}
          {isSyncing && !syncError && (
            <div className="mb-4 border border-primary/20 bg-primary/5 px-4 py-2 text-xs font-semibold text-primary">
              Synchronisation avec Forge Console...
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
