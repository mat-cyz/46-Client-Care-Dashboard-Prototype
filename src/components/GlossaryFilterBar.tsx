import { useId } from 'react'
import { RotateCcw } from 'lucide-react'
import { GLOSSARY_PAGES, PAGE_LABELS } from '../data/glossaryData'
import type { PageId } from '../types/navigation'
import { SingleSelect } from './SingleSelect'

export const ALL_PAGES = 'All'

export interface GlossaryFilters {
  search: string
  page: PageId | typeof ALL_PAGES
}

export const defaultGlossaryFilters: GlossaryFilters = { search: '', page: ALL_PAGES }

const PAGE_OPTIONS = [ALL_PAGES, ...GLOSSARY_PAGES]

export function GlossaryFilterBar({ filters, onChange }: { filters: GlossaryFilters; onChange: (filters: GlossaryFilters) => void }) {
  const searchId = useId()

  return (
    <section className="filter-bar" aria-label="Glossary filters">
      <div className="filter-controls">
        <div className="filter-field glossary-search">
          <label htmlFor={searchId} className="filter-label">Search KPI definitions</label>
          <input
            id={searchId}
            type="search"
            value={filters.search}
            placeholder="KPI, definition, or source"
            onChange={(event) => onChange({ ...filters, search: event.target.value })}
          />
        </div>
        <SingleSelect
          label="Page"
          options={PAGE_OPTIONS}
          value={filters.page}
          onChange={(value) => onChange({ ...filters, page: value as GlossaryFilters['page'] })}
          format={(option) => (option === ALL_PAGES ? 'All pages' : PAGE_LABELS[option as PageId])}
        />
        <button type="button" className="reset-button" onClick={() => onChange(defaultGlossaryFilters)}>
          <RotateCcw size={14} aria-hidden="true" />
          Reset
        </button>
      </div>
    </section>
  )
}
