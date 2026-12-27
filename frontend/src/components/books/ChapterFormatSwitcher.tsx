import { BookOpen, Headphones, PlayCircle } from 'lucide-react'
import { useId } from 'react'
import type { PurchasedBookOverview } from '../../types/purchasedBook'

type ChapterFormats = PurchasedBookOverview['chapters'][number]['formats']
export type ChapterFormat = keyof ChapterFormats

interface ChapterFormatSwitcherProps {
  formats: ChapterFormats
  selected: ChapterFormat
  onChange: (format: ChapterFormat) => void
}

const options = [
  { key: 'text', label: 'Read', Icon: BookOpen },
  { key: 'audio', label: 'Listen', Icon: Headphones },
  { key: 'video', label: 'Watch', Icon: PlayCircle },
] as const

export default function ChapterFormatSwitcher({
  formats,
  selected,
  onChange,
}: ChapterFormatSwitcherProps) {
  const groupName = useId()

  return (
    <fieldset className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
      <legend className="sr-only">Chapter format</legend>
      {options.filter(({ key }) => formats[key]).map(({ key, label, Icon }) => (
        <label key={key} className="cursor-pointer">
          <input
            type="radio"
            name={groupName}
            checked={selected === key}
            onChange={() => onChange(key)}
            className="peer sr-only"
          />
          <span className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-secondary peer-checked:bg-accent-soft peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-accent motion-safe:transition-colors">
            <Icon aria-hidden="true" size={17} />
            {label}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
