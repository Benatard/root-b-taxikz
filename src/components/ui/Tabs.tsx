interface TabItem {
  key: string
  label: string
  count?: number
}

interface TabsProps {
  items: TabItem[]
  value: string
  onChange: (key: string) => void
}

export default function Tabs({ items, value, onChange }: TabsProps) {
  return (
    <div className="scrollbar-none flex gap-1 overflow-x-auto border-b border-stroke dark:border-[#2C303B]">
      {items.map((item) => {
        const active = item.key === value
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={`relative flex items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-semibold transition-colors ${
              active
                ? 'text-primary'
                : 'text-body hover:text-dark dark:text-body-dark dark:hover:text-white'
            }`}
          >
            {item.label}
            {typeof item.count === 'number' && (
              <span
                className={`px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? 'bg-primary/10 text-primary' : 'bg-black/5 text-body dark:bg-white/10'
                }`}
              >
                {item.count}
              </span>
            )}
            {active && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-primary" />}
          </button>
        )
      })}
    </div>
  )
}
