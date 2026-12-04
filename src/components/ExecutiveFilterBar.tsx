import { RotateCcw } from 'lucide-react'
import { defaultExecFilters, execFilterOptions } from '../data/executiveData'
import type { ExecFilters } from '../types/executive'
import { DateHierarchySelect } from './DateHierarchySelect'
import { MultiSelect } from './MultiSelect'

export function ExecutiveFilterBar({ filters, onChange }: { filters: ExecFilters; onChange: (filters: ExecFilters) => void }) {
  const update = <K extends keyof ExecFilters>(key: K, value: ExecFilters[K]) => onChange({ ...filters, [key]: value })

  return (
    <section className="filter-bar" aria-label="Dashboard filters">
      <div className="filter-controls">
        <MultiSelect label="Team" options={execFilterOptions.teams} value={filters.teams} onChange={(v) => update('teams', v)} />
        <DateHierarchySelect label="Date Range" value={filters.dates} onChange={(v) => update('dates', v)} />
        <MultiSelect label="Channel" options={execFilterOptions.channels} value={filters.channels} onChange={(v) => update('channels', v)} />
        <MultiSelect label="Division" options={execFilterOptions.divisions} value={filters.divisions} onChange={(v) => update('divisions', v)} />
        <MultiSelect label="Contact Reason" options={execFilterOptions.reasons} value={filters.reasons} onChange={(v) => update('reasons', v)} searchable />
        <button type="button" className="reset-button" onClick={() => onChange(defaultExecFilters)}>
          <RotateCcw size={14} aria-hidden="true" />
          Reset
        </button>
      </div>
    </section>
  )
}
