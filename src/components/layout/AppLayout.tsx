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
    <div className="bg-grid min-h-screen bg-[#F5F6F8] bg-fixed dark:bg-[#161B24]">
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
            <div className="mb-4 flex items-center gap-2 border border-primary/25 bg-primary/[0.06] px-4 py-2 font-mono text-xs text-primary dark:text-primary-light">
              <span className="h-1.5 w-1.5 animate-pulse bg-current" />
              synchronisation avec forge console…
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
