import { useMemo, useState } from 'react'
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiDownload,
  FiExternalLink,
  FiFileText,
  FiPlus,
  FiSearch,
  FiTrash2,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { DocumentBadge, DocumentTypeBadge } from '../../../components/ui/StatusBadge'
import { downloadCsv } from '../../../lib/csv'
import {
  documentTypeLabels,
  driverName,
  getDocumentStatus,
  getDriver,
  getVehicle,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import DocumentFormModal from '../components/DocumentFormModal'

export default function DocumentsPage() {
  const { db, updateDb, recordAudit, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'documents.manage') : false
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)

  const documents = useMemo(
    () =>
      db.documents
        .map((document) => ({
          document,
          status: getDocumentStatus(document),
          owner: document.vehicleId
            ? vehicleLabel(getVehicle(db, document.vehicleId))
            : driverName(getDriver(db, document.driverId)),
        }))
        .sort((a, b) => b.document.issuedAt.localeCompare(a.document.issuedAt)),
    [db],
  )

  const stats = useMemo(
    () => ({
      total: documents.length,
      valid: documents.filter((item) => item.status === 'valid').length,
      soon: documents.filter((item) => item.status === 'soon').length,
      expired: documents.filter((item) => item.status === 'expired').length,
    }),
    [documents],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return documents.filter(({ document, status, owner }) => {
      const haystack = [
        document.title,
        document.reference,
        owner,
        documentTypeLabels[document.type],
      ]
        .join(' ')
        .toLowerCase()
      if (term && !haystack.includes(term)) return false
      if (typeFilter !== 'all' && document.type !== typeFilter) return false
      if (statusFilter !== 'all' && status !== statusFilter) return false
      return true
    })
  }, [documents, search, typeFilter, statusFilter])

  const remove = (documentId: string) => {
    const document = db.documents.find((item) => item.id === documentId)
    if (!document) return
    if (!window.confirm(`Supprimer le document « ${document.title} » ?`)) return
    updateDb((draft) => {
      draft.documents = draft.documents.filter((item) => item.id !== documentId)
    })
    recordAudit(
      'Suppression document',
      'Document',
      documentId,
      document.title,
      '',
      'Suppression depuis la gestion documentaire',
    )
    notify('Le document a été supprimé.')
  }

  const exportCsv = () => {
    if (filtered.length === 0) return notify('Aucun document à exporter.', 'warning')
    downloadCsv(
      `documents-${todayISO()}.csv`,
      filtered.map(({ document, status, owner }) => ({
        Titre: document.title,
        Type: documentTypeLabels[document.type],
        Référence: document.reference,
        Propriétaire: owner,
        'Délivré le': document.issuedAt,
        'Expire le': document.expiresAt,
        Statut: status,
      })),
    )
    notify('Export CSV généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Administration"
        title="Contrats & documents"
        subtitle="Permis, assurances, cartes roses et échéances administratives."
        actions={
          <>
            <button type="button" onClick={exportCsv} className="btn-ghost-root">
              <FiDownload className="h-4 w-4" />
              Exporter
            </button>
            {canManage && (
              <button type="button" onClick={() => setFormOpen(true)} className="btn-primary-root">
                <FiPlus className="h-4 w-4" />
                Nouveau document
              </button>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Documents" value={formatNumber(stats.total)} icon={FiFileText} hint="Fichiers enregistrés" />
        <StatCard label="Valides" value={formatNumber(stats.valid)} icon={FiCheckCircle} hint="Aucune échéance proche" tone="success" />
        <StatCard label="Bientôt expirés" value={formatNumber(stats.soon)} icon={FiClock} hint="Moins de 30 jours" tone="warning" />
        <StatCard label="Expirés" value={formatNumber(stats.expired)} icon={FiAlertTriangle} hint="À renouveler" tone="danger" />
      </div>

      <div className="card-root">
        <div className="grid grid-cols-1 gap-3 border-b border-stroke/70 p-4 dark:border-[#2C303B] lg:grid-cols-[1fr_220px_190px] lg:items-center">
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un document, une référence..."
              className="input-root pl-9"
            />
          </div>
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="input-root">
            <option value="all">Tous les types</option>
            {(Object.keys(documentTypeLabels) as Array<keyof typeof documentTypeLabels>).map((key) => (
              <option key={key} value={key}>
                {documentTypeLabels[key]}
              </option>
            ))}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="input-root">
            <option value="all">Tous les statuts</option>
            <option value="valid">Valides</option>
            <option value="soon">Bientôt expirés</option>
            <option value="expired">Expirés</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucun document trouvé"
            description="Ajustez les filtres ou ajoutez un document administratif."
            action={
              canManage ? (
                <button type="button" onClick={() => setFormOpen(true)} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Nouveau document
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Type</th>
                  <th>Propriétaire</th>
                  <th>Délivré le</th>
                  <th>Expire le</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(({ document, status, owner }) => (
                  <tr key={document.id}>
                    <td>
                      <p className="text-xs font-semibold text-dark dark:text-white">{document.title}</p>
                      <p className="text-[11px] text-body dark:text-body-dark">{document.reference || '—'}</p>
                    </td>
                    <td>
                      <DocumentTypeBadge document={document} />
                    </td>
                    <td className="text-xs text-body dark:text-body-dark">{owner}</td>
                    <td className="whitespace-nowrap text-xs">{formatDate(document.issuedAt)}</td>
                    <td className="whitespace-nowrap text-xs">{document.expiresAt ? formatDate(document.expiresAt) : '—'}</td>
                    <td>
                      <DocumentBadge status={status} />
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        {document.fileUrl && (
                          <a
                            href={document.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-icon"
                            title="Ouvrir le fichier"
                          >
                            <FiExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => remove(document.id)}
                            className="btn-icon hover:border-danger hover:text-danger"
                            title="Supprimer"
                          >
                            <FiTrash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canManage && <DocumentFormModal open={formOpen} onClose={() => setFormOpen(false)} />}
    </div>
  )
}
