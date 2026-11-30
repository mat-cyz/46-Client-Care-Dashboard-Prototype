import { RotateCcw } from 'lucide-react'
import { defaultScorecardFilters, isoWeek, scorecardFilterOptions, weekRangeLabel } from '../data/scorecardData'
import type { ScorecardFilters } from '../types/scorecard'
import { MultiSelect } from './MultiSelect'
import { SingleSelect } from './SingleSelect'

const weekOption = (week: string) => `W${isoWeek(week)} \u00b7 ${weekRangeLabel(week)}`

export function ScorecardFilterBar({ filters, onChange }: { filters: ScorecardFilters; onChange: (filters: ScorecardFilters) => void }) {
  const update = <K extends keyof ScorecardFilters>(key: K, value: ScorecardFilters[K]) => onChange({ ...filters, [key]: value })

  return (
    <section className="filter-bar" aria-label="Dashboard filters">
      <div className="filter-controls">
        <SingleSelect label="Advisor" options={scorecardFilterOptions.advisors} value={filters.advisor} onChange={(v) => update('advisor', v)} />
        <SingleSelect label="Week" options={scorecardFilterOptions.weeks} value={filters.week} onChange={(v) => update('week', v)} format={weekOption} />
        <MultiSelect label="Channel" options={scorecardFilterOptions.channels} value={filters.channels} onChange={(v) => update('channels', v)} />
        <button type="button" className="reset-button" onClick={() => onChange(defaultScorecardFilters)}>
          <RotateCcw size={14} aria-hidden="true" />
          Reset
        </button>
      </div>
    </section>
  )
}
