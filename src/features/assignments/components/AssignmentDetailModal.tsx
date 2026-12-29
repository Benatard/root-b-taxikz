import { FiCalendar, FiEdit, FiPlay, FiStopCircle } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import Modal from '../../../components/ui/Modal'
import { Badge, DueBadge } from '../../../components/ui/StatusBadge'
import {
  driverName,
  dueRemaining,
  frequencyLabels,
  getDriver,
  getVehicle,
  resolveDueStatus,
  vehicleLabel,
  hasDriverDays,
  nextDriverDay,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber } from '../../../lib/format'
import type { Assignment } from '../../../types'

interface AssignmentDetailModalProps {
  open: boolean
  onClose: () => void
  assignment: Assignment | null
  onEdit?: (assignment: Assignment) => void
  onEnd?: (assignment: Assignment) => void
  onGenerate?: (assignment: Assignment) => void
}

const statusLabels: Record<Assignment['status'], string> = {
  active: 'Active',
  ended: 'Terminée',
  cancelled: 'Annulée',
}

export default function AssignmentDetailModal({
  open,
  onClose,
  assignment,
  onEdit,
  onEnd,
  onGenerate,
}: AssignmentDetailModalProps) {
  const { db } = useData()
  if (!assignment) return null

  const currency = db.company.currency
  const driver = getDriver(db, assignment.driverId)
  const vehicle = getVehicle(db, assignment.vehicleId)
  const dues = db.dues
    .filter((due) => due.assignmentId === assignment.id)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
  const expected = dues.reduce((total, due) => total + due.expectedAmount, 0)
  const paid = dues.reduce((total, due) => total + due.paidAmount, 0)
  const remaining = dues.reduce((total, due) => total + dueRemaining(due), 0)
  const rate = expected ? Math.round((paid / expected) * 100) : 0
  const isActive = assignment.status === 'active'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={assignment.number}
      subtitle={`${driverName(driver)} · ${vehicleLabel(vehicle)}`}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Fermer
          </button>
          {isActive && onGenerate && (
            <button type="button" onClick={() => onGenerate(assignment)} className="btn-ghost-root">
              <FiPlay className="h-4 w-4" />
              Générer les échéances
            </button>
          )}
          {isActive && onEnd && (
            <button type="button" onClick={() => onEnd(assignment)} className="btn-ghost-root text-danger">
              <FiStopCircle className="h-4 w-4" />
              Terminer
            </button>
          )}
          {isActive && onEdit && (
            <button type="button" onClick={() => onEdit(assignment)} className="btn-primary-root">
              <FiEdit className="h-4 w-4" />
              Modifier
            </button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Statut</p>
            <div className="mt-1.5">
              <Badge tone={assignment.status === 'active' ? 'success' : assignment.status === 'ended' ? 'neutral' : 'danger'}>
                {statusLabels[assignment.status]}
              </Badge>
            </div>
          </div>
          {[
            { label: 'Montant attendu', value: formatMoney(assignment.expectedAmount, currency) },
            { label: 'Encaissé', value: formatMoney(paid, currency) },
            { label: 'Taux', value: `${rate}%` },
          ].map((item) => (
            <div key={item.label} className="border border-stroke/70 p-3 dark:border-[#353E4D]">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                {item.label}
              </p>
              <p className="mt-1.5 text-sm font-bold text-dark dark:text-white">{item.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Conditions actuelles
            </h3>
            <dl className="space-y-2 text-sm">
              {[
                ['Période', `${formatDate(assignment.startDate)} → ${formatDate(assignment.endDate)}`],
                ['Fréquence', frequencyLabels[assignment.frequency]],
                ['Heure limite', assignment.dueTime],
                ...(hasDriverDays(assignment)
                  ? [
                      ['Jour chauffeur', `1 jour sur ${assignment.driverDayEvery}`],
                      ...(assignment.status === 'active'
                        ? [['Prochain jour chauffeur', formatDate(nextDriverDay(assignment)) || '—']]
                        : []),
                    ]
                  : []),
                ['Jours travaillés', assignment.workingDays || '—'],
                ['Jours de repos', assignment.restDays || '—'],
                ['Échéances', formatNumber(dues.length)],
                ['Reste dû', formatMoney(remaining, currency)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-stroke/50 pb-2 dark:border-[#353E4D]/60">
                  <dt className="text-body dark:text-body-dark">{label}</dt>
                  <dd className="text-right font-semibold text-dark dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Clauses
            </h3>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-body dark:text-body-dark">Panne</p>
                <p className="mt-1 leading-relaxed text-dark dark:text-white">{assignment.breakdownTerms || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-body dark:text-body-dark">Absence</p>
                <p className="mt-1 leading-relaxed text-dark dark:text-white">{assignment.absenceTerms || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-body dark:text-body-dark">Notes</p>
                <p className="mt-1 leading-relaxed text-dark dark:text-white">{assignment.notes || '—'}</p>
              </div>
            </div>
          </div>
        </div>

        <div>
          <h3 className="mb-3 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            <FiCalendar className="h-3.5 w-3.5" />
            Historique des conditions
          </h3>
          <div className="overflow-x-auto border border-stroke/70 dark:border-[#353E4D]">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Effective le</th>
                  <th className="text-right">Montant</th>
                  <th>Fréquence</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {assignment.conditionHistory.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-sm text-body dark:text-body-dark">
                      Aucune condition enregistrée.
                    </td>
                  </tr>
                )}
                {[...assignment.conditionHistory]
                  .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))
                  .map((condition) => (
                    <tr key={condition.id}>
                      <td className="whitespace-nowrap text-xs">{formatDate(condition.effectiveFrom)}</td>
                      <td className="text-right text-xs font-semibold">{formatMoney(condition.amount, currency)}</td>
                      <td className="text-xs">{frequencyLabels[condition.frequency]}</td>
                      <td className="text-xs text-body dark:text-body-dark">{condition.note}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Dernières échéances
          </h3>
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
                </tr>
              </thead>
              <tbody>
                {dues.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-sm text-body dark:text-body-dark">
                      Aucune échéance générée.
                    </td>
                  </tr>
                )}
                {dues.slice(0, 12).map((due) => (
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Modal>
  )
}
