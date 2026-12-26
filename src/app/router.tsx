import { Route, Routes } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout'
import AccountPage from '../features/account/pages/AccountPage'
import AdvancesPage from '../features/advances/pages/AdvancesPage'
import AssignmentsPage from '../features/assignments/pages/AssignmentsPage'
import AssistantPage from '../features/assistant/pages/AssistantPage'
import LoginPage from '../features/auth/pages/LoginPage'
import DashboardPage from '../features/dashboard/pages/DashboardPage'
import DebtsPage from '../features/debts/pages/DebtsPage'
import DocumentsPage from '../features/documents/pages/DocumentsPage'
import DriverSpacePage from '../features/driver-space/pages/DriverSpacePage'
import DriversPage from '../features/drivers/pages/DriversPage'
import ExpensesPage from '../features/expenses/pages/ExpensesPage'
import GpsPage from '../features/gps/pages/GpsPage'
import LandingPage from '../features/home/pages/LandingPage'
import MaintenancePage from '../features/maintenance/pages/MaintenancePage'
import MileagePage from '../features/mileage/pages/MileagePage'
import NotFoundPage from '../features/misc/pages/NotFoundPage'
import NotificationsPage from '../features/notifications/pages/NotificationsPage'
import PaymentsPage from '../features/payments/pages/PaymentsPage'
import QuickCollectionPage from '../features/payments/pages/QuickCollectionPage'
import ReportsPage from '../features/reports/pages/ReportsPage'
import SettingsPage from '../features/settings/pages/SettingsPage'
import TreasuryPage from '../features/treasury/pages/TreasuryPage'
import UsersPage from '../features/users/pages/UsersPage'
import VehiclesPage from '../features/vehicles/pages/VehiclesPage'
import { RequireAuth, RequireModule } from './guards'

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/connexion" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/app" element={<AppLayout />}>
          <Route
            index
            element={
              <RequireModule module="dashboard">
                <DashboardPage />
              </RequireModule>
            }
          />
          <Route
            path="chauffeurs"
            element={
              <RequireModule module="drivers">
                <DriversPage />
              </RequireModule>
            }
          />
          <Route
            path="vehicules"
            element={
              <RequireModule module="vehicles">
                <VehiclesPage />
              </RequireModule>
            }
          />
          <Route
            path="gps"
            element={
              <RequireModule module="gps">
                <GpsPage />
              </RequireModule>
            }
          />
          <Route
            path="affectations"
            element={
              <RequireModule module="assignments">
                <AssignmentsPage />
              </RequireModule>
            }
          />
          <Route
            path="versements"
            element={
              <RequireModule module="payments">
                <PaymentsPage />
              </RequireModule>
            }
          />
          <Route
            path="encaissement"
            element={
              <RequireModule module="payments">
                <QuickCollectionPage />
              </RequireModule>
            }
          />
          <Route
            path="dettes"
            element={
              <RequireModule module="debts">
                <DebtsPage />
              </RequireModule>
            }
          />
          <Route
            path="depenses"
            element={
              <RequireModule module="expenses">
                <ExpensesPage />
              </RequireModule>
            }
          />
          <Route
            path="avances"
            element={
              <RequireModule module="advances">
                <AdvancesPage />
              </RequireModule>
            }
          />
          <Route
            path="maintenance"
            element={
              <RequireModule module="maintenance">
                <MaintenancePage />
              </RequireModule>
            }
          />
          <Route
            path="kilometrage"
            element={
              <RequireModule module="mileage">
                <MileagePage />
              </RequireModule>
            }
          />
          <Route
            path="documents"
            element={
              <RequireModule module="documents">
                <DocumentsPage />
              </RequireModule>
            }
          />
          <Route
            path="tresorerie"
            element={
              <RequireModule module="treasury">
                <TreasuryPage />
              </RequireModule>
            }
          />
          <Route
            path="rapports"
            element={
              <RequireModule module="reports">
                <ReportsPage />
              </RequireModule>
            }
          />
          <Route
            path="notifications"
            element={
              <RequireModule module="notifications">
                <NotificationsPage />
              </RequireModule>
            }
          />
          <Route
            path="assistant"
            element={
              <RequireModule module="assistant">
                <AssistantPage />
              </RequireModule>
            }
          />
          <Route
            path="utilisateurs"
            element={
              <RequireModule module="users">
                <UsersPage />
              </RequireModule>
            }
          />
          <Route
            path="parametres"
            element={
              <RequireModule module="settings">
                <SettingsPage />
              </RequireModule>
            }
          />
          <Route
            path="mon-espace"
            element={
              <RequireModule module="driverSpace">
                <DriverSpacePage />
              </RequireModule>
            }
          />
          <Route path="mon-compte" element={<AccountPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
