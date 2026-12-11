import { DATA_SOURCES, GLOSSARY_ENTRIES, PAGE_LABELS, REFRESH_RULES, TARGETS } from '../data/glossaryData'
import { datasetMeta } from '../data/mockData'
import type { PageId } from '../types/navigation'
import { fmtDate, fmtRefreshed } from '../utils/format'
import { Footer } from '../components/Footer'
import { ALL_PAGES } from '../components/GlossaryFilterBar'
import type { GlossaryFilters } from '../components/GlossaryFilterBar'
import { Panel } from '../components/Panel'

function PageLink({ page, onNavigate }: { page: PageId; onNavigate: (page: PageId) => void }) {
  return (
    <a
      href={`#${page}`}
      onClick={(event) => {
        event.preventDefault()
        onNavigate(page)
      }}
    >
      {PAGE_LABELS[page]}
    </a>
  )
}

export function GlossaryPage({ filters, onNavigate }: { filters: GlossaryFilters; onNavigate: (page: PageId) => void }) {
  const query = filters.search.trim().toLowerCase()
  const entries = GLOSSARY_ENTRIES.filter(
    (entry) =>
      (filters.page === ALL_PAGES || entry.page === filters.page) &&
      (!query || `${entry.term} ${entry.definition} ${entry.source} ${PAGE_LABELS[entry.page]}`.toLowerCase().includes(query)),
  )

  return (
    <div className="page glossary-page">
      <div className="page-header">
        <div>
          <h1>Glossary</h1>
          <p>Reference for KPI definitions, data sources, and refresh rules across the Client Care dashboard</p>
        </div>
        <span className="badge">Mock data</span>
      </div>

      <div className="chart-grid glossary-grid">
        <Panel title="KPI Definitions" subtitle={`${entries.length} of ${GLOSSARY_ENTRIES.length} definitions shown`} className="feature">
          {entries.length === 0 ? (
            <div className="state-message" role="status">No definitions match the search. Adjust or reset the filters to continue.</div>
          ) : (
            <div className="table-wrap">
              <table className="glossary-table">
                <thead>
                  <tr>
                    <th scope="col">KPI / Term</th>
                    <th scope="col">Definition</th>
                    <th scope="col">Page</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={`${entry.page}-${entry.term}`}>
                      <th scope="row">{entry.term}</th>
                      <td>{entry.definition}</td>
                      <td><PageLink page={entry.page} onNavigate={onNavigate} /></td>
                      <td>{entry.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Data Sources" subtitle="Systems feeding the Federated Data Platform (FDP)">
          <div className="table-wrap">
            <table className="glossary-table">
              <thead>
                <tr>
                  <th scope="col">Source</th>
                  <th scope="col">Provides</th>
                  <th scope="col">Used on</th>
                </tr>
              </thead>
              <tbody>
                {DATA_SOURCES.map((source) => (
                  <tr key={source.name}>
                    <th scope="row">{source.name}</th>
                    <td>{source.provides}</td>
                    <td>{source.usedOn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          title="Refresh Rules"
          subtitle={`Last refreshed ${fmtRefreshed(datasetMeta.lastRefreshed)} \u00b7 Data through ${fmtDate(datasetMeta.dataThrough)}`}
        >
          <div className="table-wrap">
            <table className="glossary-table">
              <thead>
                <tr>
                  <th scope="col">Rule</th>
                  <th scope="col">Description</th>
                </tr>
              </thead>
              <tbody>
                {REFRESH_RULES.map(([term, text]) => (
                  <tr key={term}>
                    <th scope="row">{term}</th>
                    <td>{text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Targets and Thresholds" subtitle="Benchmarks used for status and variance" className="feature">
          <div className="table-wrap">
            <table className="glossary-table">
              <thead>
                <tr>
                  <th scope="col">Measure</th>
                  <th scope="col" className="num">Target</th>
                  <th scope="col">Rule</th>
                  <th scope="col">Page</th>
                </tr>
              </thead>
              <tbody>
                {TARGETS.map((row) => (
                  <tr key={`${row.page}-${row.measure}`}>
                    <th scope="row">{row.measure}</th>
                    <td className="num">{row.target}</td>
                    <td>{row.rule}</td>
                    <td><PageLink page={row.page} onNavigate={onNavigate} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Footer meta={datasetMeta} definitions={null} />
    </div>
  )
}
