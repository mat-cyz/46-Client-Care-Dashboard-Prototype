import { useDeferredValue, useState } from 'react'
import { DashboardShell } from '../components/DashboardShell'
import { GlossaryFilterBar, defaultGlossaryFilters } from '../components/GlossaryFilterBar'
import type { GlossaryFilters } from '../components/GlossaryFilterBar'
import { GlossaryPage } from '../pages/GlossaryPage'
import type { PageId } from '../types/navigation'

export function GlossaryView({ page, onNavigate }: { page: PageId; onNavigate: (page: PageId) => void }) {
  const [filters, setFilters] = useState<GlossaryFilters>(defaultGlossaryFilters)
  const deferredFilters = useDeferredValue(filters)

  return (
    <DashboardShell page={page} onNavigate={onNavigate} filterBar={<GlossaryFilterBar filters={filters} onChange={setFilters} />}>
      <GlossaryPage filters={deferredFilters} onNavigate={onNavigate} />
    </DashboardShell>
  )
}
