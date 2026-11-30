import { useId } from 'react'
import { ChevronDown } from 'lucide-react'

interface SingleSelectProps {
  label: string
  options: readonly string[]
  value: string
  onChange: (value: string) => void
  format?: (option: string) => string
}

export function SingleSelect({ label, options, value, onChange, format = (option) => option }: SingleSelectProps) {
  const id = useId()
  return (
    <div className="filter-field">
      <label htmlFor={id} className="filter-label">{label}</label>
      <div className="select-native">
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option} value={option}>{format(option)}</option>
          ))}
        </select>
        <ChevronDown size={14} aria-hidden="true" />
      </div>
    </div>
  )
}
