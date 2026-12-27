import { FiChevronDown } from 'react-icons/fi'
import { formatNumber } from '../../lib/format'

interface ShowMoreProps {
  shown: number
  total: number
  onMore: () => void
  onAll: () => void
}

export default function ShowMore({ shown, total, onMore, onAll }: ShowMoreProps) {
  if (shown >= total) return null
  return (
    <div className="flex flex-col items-center gap-2 border-t border-stroke/70 px-4 py-4 dark:border-[#353E4D] sm:flex-row sm:justify-between">
      <p className="text-xs text-body dark:text-body-dark">
        {formatNumber(shown)} sur {formatNumber(total)} affichés
      </p>
      <div className="flex gap-2">
        <button type="button" className="btn-ghost-root px-4 py-2 text-xs" onClick={onMore}>
          <FiChevronDown className="h-4 w-4" />
          Afficher plus
        </button>
        <button type="button" className="btn-ghost-root px-4 py-2 text-xs" onClick={onAll}>
          Tout afficher
        </button>
      </div>
    </div>
  )
}
