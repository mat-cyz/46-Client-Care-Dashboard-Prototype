import { useDeferredValue, useEffect, useState } from 'react'
import { DashboardShell } from '../components/DashboardShell'
import { ScorecardFilterBar } from '../components/ScorecardFilterBar'
import { defaultScorecardFilters } from '../data/scorecardData'
import { AdvisorScorecardPage } from '../pages/AdvisorScorecardPage'
import { scorecardDataAdapter } from '../services/scorecardService'
import type { PageId } from '../types/navigation'
import type { ScorecardData, ScorecardFilters } from '../types/scorecard'

export function AdvisorScorecardView({ page, onNavigate }: { page: PageId; onNavigate: (page: PageId) => void }) {
  const [filters, setFilters] = useState<ScorecardFilters>(defaultScorecardFilters)
  const deferredFilters = useDeferredValue(filters)
  const [data, setData] = useState<ScorecardData | null>(null)
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState('loading')
    scorecardDataAdapter
      .getScorecardData(deferredFilters, controller.signal)
      .then((result) => {
        setData(result)
        setState('loaded')
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setState('error')
      })
    return () => controller.abort()
  }, [deferredFilters, attempt])

  return (
    <DashboardShell page={page} onNavigate={onNavigate} filterBar={<ScorecardFilterBar filters={filters} onChange={setFilters} />}>
      <AdvisorScorecardPage data={data} state={state} onRetry={() => setAttempt((n) => n + 1)} />
    </DashboardShell>
  )
}
