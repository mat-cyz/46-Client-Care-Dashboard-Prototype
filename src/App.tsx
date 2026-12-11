import { useEffect, useState } from 'react'
import type { PageId } from './types/navigation'
import { pageFromHash } from './types/navigation'
import { AdvisorScorecardView } from './views/AdvisorScorecardView'
import { CaseManagementView } from './views/CaseManagementView'
import { ExecutiveOverviewView } from './views/ExecutiveOverviewView'
import { GlossaryView } from './views/GlossaryView'
import { QualityAssessmentView } from './views/QualityAssessmentView'

function App() {
  const [page, setPage] = useState<PageId>(() => pageFromHash(window.location.hash))

  useEffect(() => {
    const onHashChange = () => setPage(pageFromHash(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = (next: PageId) => {
    window.location.hash = next
    setPage(next)
  }

  if (page === 'executive-overview') return <ExecutiveOverviewView page={page} onNavigate={navigate} />
  if (page === 'case-management') return <CaseManagementView page={page} onNavigate={navigate} />
  if (page === 'advisor-scorecard') return <AdvisorScorecardView page={page} onNavigate={navigate} />
  if (page === 'glossary') return <GlossaryView page={page} onNavigate={navigate} />
  return <QualityAssessmentView page={page} onNavigate={navigate} />
}

export default App
