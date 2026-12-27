import { FiSlash } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { DueBadge } from '../../../components/ui/StatusBadge'
import {
  driverName,
  dueRemaining,
  getDriver,
  getDriverAssignment,
  getDriverDebt,
  getDriverDues,
  getVehicle,
  resolveDueStatus,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import type { ID } from '../../../types'

interface DriverDebtsModalProps {
  open: boolean
  onClose: () => void
  driverId: ID | null
  onCollect?: (assignmentId: string) => void
}

export default function DriverDebtsModal({ open, onClose, driverId, onCollect }: DriverDebtsModalProps) {
  const { db, waiveDue, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'debts.manage') : false
  const driver = driverId ? getDriver(db, driverId) : undefined
  if (!driver) return null

  const currency = db.company.currency
  const assignment = getDriverAssignment(db, driver.id)
  const vehicle = assignment ? getVehicle(db, assignment.vehicleId) : undefined
  const dues = getDriverDues(db, driver.id).filter((due) => dueRemaining(due) > 0)
  const debt = getDriverDebt(db, driver.id)

  const waive = (dueId: string) => {
    const reason = window.prompt('Motif de l’annulation de cette échéance :')
    if (!reason || !reason.trim()) return
    try {
      waiveDue(dueId, reason.trim())
      notify('L’échéance a été annulée.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Annulation impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Dettes de ${driverName(driver)}`}
      subtitle={`${driver.code} · dette arrivée à terme : ${formatMoney(debt, currency)}`}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Fermer
          </button>
          {onCollect && assignment && (
            <button type="button" onClick={() => onCollect(assignment.id)} className="btn-primary-root">
              Encaisser un versement
            </button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Dette</p>
            <p className="mt-1 text-sm font-bold text-danger">{formatMoney(debt, currency)}</p>
          </div>
          <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Véhicule</p>
            <p className="mt-1 text-sm font-bold text-dark dark:text-white">{vehicle ? vehicleLabel(vehicle) : '—'}</p>
          </div>
          <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Échéances impayées</p>
            <p className="mt-1 text-sm font-bold text-dark dark:text-white">{dues.length}</p>
          </div>
        </div>

        <div className="overflow-x-auto border border-stroke/70 dark:border-[#353E4D]">
          <table className="table-root">
            <thead>
              <tr>
                <th>Période</th>
                <th>Échéance</th>
                <th className="text-right">Attendu</th>
                <th className="text-right">Payé</th>
                <th className="text-right">Reste</th>
                <th>Statut</th>
                {canManage && <th className="text-right">Action</th>}
              </tr>
            </thead>
            <tbody>
              {dues.length === 0 && (
                <tr>
                  <td colSpan={canManage ? 7 : 6} className="text-center text-sm text-body dark:text-body-dark">
                    Aucune échéance impayée.
                  </td>
                </tr>
              )}
              {dues.map((due) => (
                <tr key={due.id}>
                  <td className="whitespace-nowrap text-xs">
                    {formatDate(due.periodStart)} → {formatDate(due.periodEnd)}
                  </td>
                  <td className="whitespace-nowrap text-xs">{formatDate(due.dueDate)}</td>
                  <td className="text-right text-xs">{formatMoney(due.expectedAmount, currency)}</td>
                  <td className="text-right text-xs font-semibold text-success">{formatMoney(due.paidAmount, currency)}</td>
                  <td className="text-right text-xs font-semibold text-danger">{formatMoney(dueRemaining(due), currency)}</td>
                  <td>
                    <DueBadge status={resolveDueStatus(due)} />
                  </td>
                  {canManage && (
                    <td>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => waive(due.id)}
                          className="btn-icon hover:border-warning hover:text-warning"
                          title="Annuler cette échéance"
                        >
                          <FiSlash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs leading-relaxed text-body dark:text-body-dark">
          Les échéances annulées sont conservées dans l’historique et n’entrent plus dans le calcul de la dette.
          Les paiements partiels restent visibles jusqu’au règlement complet.
        </p>
      </div>
    </Modal>
  )
}
