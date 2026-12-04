import { useDeferredValue, useEffect, useState } from 'react'
import { DashboardShell } from '../components/DashboardShell'
import { ExecutiveFilterBar } from '../components/ExecutiveFilterBar'
import { defaultExecFilters } from '../data/executiveData'
import { ExecutivePage } from '../pages/ExecutivePage'
import { execDataAdapter } from '../services/executiveService'
import type { PageId } from '../types/navigation'
import type { ExecDashboardData, ExecFilters } from '../types/executive'

export function ExecutiveOverviewView({ page, onNavigate }: { page: PageId; onNavigate: (page: PageId) => void }) {
  const [filters, setFilters] = useState<ExecFilters>(defaultExecFilters)
  const deferredFilters = useDeferredValue(filters)
  const [data, setData] = useState<ExecDashboardData | null>(null)
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState('loading')
    execDataAdapter
      .getExecutiveData(deferredFilters, controller.signal)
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
    <DashboardShell page={page} onNavigate={onNavigate} filterBar={<ExecutiveFilterBar filters={filters} onChange={setFilters} />}>
      <ExecutivePage data={data} state={state} onRetry={() => setAttempt((n) => n + 1)} />
    </DashboardShell>
  )
}
