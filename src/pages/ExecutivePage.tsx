import { useState } from 'react'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import {
  ContactReasonChart,
  DivisionBarChart,
  DivisionTrendChart,
  HandleRateChart,
  HandleTimeChart,
  QualityTrendChart,
  ReasonMovers,
  ScoreTrendChart,
  ServiceLevelChart,
  VolumeTrendChart,
} from '../components/ExecutiveCharts'
import { Footer } from '../components/Footer'
import { KpiCard } from '../components/KpiCard'
import type { KpiComparison } from '../components/KpiCard'
import { Panel } from '../components/Panel'
import { SegmentedControl } from '../components/SegmentedControl'
import { Sparkline } from '../components/Sparkline'
import { SERVICE_LEVEL_TARGET } from '../data/executiveData'
import { serviceLevelStatus } from '../services/executiveService'
import type { ExecDashboardData } from '../types/executive'
import { fmtDuration, fmtInt, fmtPct, fmtSeconds } from '../utils/format'

type LoadState = 'loading' | 'loaded' | 'error'
type Better = 'higher' | 'lower' | 'neutral'

const VOLUME_VIEWS = ['Week', 'Month'] as const
const DIVISION_VIEWS = ['Current Period', 'Trend Over Time'] as const

const SL_LABEL = { good: 'On target', warn: 'Near target', bad: 'Below target' } as const

const EXEC_DEFINITIONS = [
  ['Contacts Offered', 'Contacts presented to Client Care across phone, chat, and email in the selected period.'],
  ['Contacts Handled', 'Offered contacts that an advisor answered or responded to.'],
  ['Handle Rate', 'Contacts Handled divided by Contacts Offered.'],
  ['Service Level', `Share of offered contacts answered within the channel's service threshold. Target ${SERVICE_LEVEL_TARGET}%; green at or above target, yellow within 3 points below, red otherwise.`],
  ['AHT', 'Average handle time: talk, hold, and after call work per handled contact.'],
  ['ACW', 'Average after call work time per handled contact.'],
  ['NPS', 'Net Promoter Score: percent promoters minus percent detractors from post-contact surveys.'],
  ['OSAT', 'Overall satisfaction, averaged on a 10-point scale from post-contact surveys.'],
  ['Average QA Score', 'Mean QA score across evaluations, on the 0 to 135 scale.'],
  ['Exceeds Expectations %', 'Share of QA evaluations where Overall QA is "Yes" (shown as Overall Exceeds Expectations Rate in the movement table and on the Quality Assessment page).'],
  ['Previous period', 'The same span of months immediately before the selection, so one month compares to the month before it. Not shown when it falls before December 2024.'],
] as const

function change(delta: number | null, better: Better, text: string, flat: boolean): KpiComparison['change'] {
  if (delta === null || Number.isNaN(delta)) return null
  const direction = flat ? 'flat' : delta > 0 ? 'up' : 'down'
  const good = direction === 'flat' || better === 'neutral' ? null : (direction === 'up') === (better === 'higher')
  return { text, direction, tone: good === null ? 'neutral' : good ? 'good' : 'bad' }
}

function pctComparison(label: string, current: number, previous: number | undefined, format: (n: number) => string, better: Better): KpiComparison {
  if (previous === undefined || previous === 0) return { label, value: 'N/A', change: null }
  const delta = ((current - previous) / previous) * 100
  return { label, value: format(previous), change: change(delta, better, `${Math.abs(delta).toFixed(1)}%`, Math.abs(delta) < 0.05) }
}

// `digits` is the displayed precision; a move smaller than half a unit of it reads as flat.
function unitComparison(label: string, current: number | null, previous: number | null | undefined, format: (n: number) => string, better: Better, unit: string, digits: number): KpiComparison {
  if (current === null || previous === null || previous === undefined) return { label, value: 'N/A', change: null }
  const delta = current - previous
  return { label, value: format(previous), change: change(delta, better, `${Math.abs(delta).toFixed(digits)}${unit}`, Math.abs(delta) < 0.5 * 10 ** -digits) }
}

const signedText = (value: number, digits: number) => `${value >= 0 ? '+' : '-'}${Math.abs(value).toFixed(digits)}`

function MiniChange({ delta, digits, better }: { delta: number | null; digits: number; better: Better }) {
  if (delta === null) return <span className="kpi-variance neutral">N/A</span>
  const flat = Math.abs(delta) < 0.5 * 10 ** -digits
  const direction = flat ? 'flat' : delta > 0 ? 'up' : 'down'
  const tone = flat || better === 'neutral' ? 'neutral' : (direction === 'up') === (better === 'higher') ? 'good' : 'bad'
  const Icon = direction === 'up' ? ArrowUp : direction === 'down' ? ArrowDown : Minus
  return (
    <span className={`kpi-variance ${tone}`}>
      <Icon size={12} aria-hidden="true" />
      <span className="sr-only">{direction === 'up' ? 'Up' : direction === 'down' ? 'Down' : 'No change'} </span>
      {flat ? (0).toFixed(digits) : signedText(delta, digits)}
    </span>
  )
}

function SectionTitle({ title, children }: { title: string; children?: string }) {
  return (
    <div className="exec-section-title">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </div>
  )
}

export function ExecutivePage({ data, state, onRetry }: { data: ExecDashboardData | null; state: LoadState; onRetry: () => void }) {
  const [volumeView, setVolumeView] = useState<(typeof VOLUME_VIEWS)[number]>('Week')
  const [divisionView, setDivisionView] = useState<(typeof DIVISION_VIEWS)[number]>('Current Period')

  if (!data) {
    return state === 'error' ? (
      <div className="state-message" role="alert">
        <p>Executive overview data could not be loaded.</p>
        <button type="button" className="reset-button" onClick={onRetry}>Retry</button>
      </div>
    ) : (
      <div className="state-message" role="status">Loading executive overview...</div>
    )
  }

  const { current, prior, priorLabel, trendMonth } = data
  const spark = (pick: (p: (typeof trendMonth)[number]) => number | null) => <Sparkline values={trendMonth.map(pick)} />
  const slStatus = serviceLevelStatus(current.serviceLevel)
  const nps = current.nps
  const osat = current.osat
  const compareLabel = prior ? priorLabel : 'Prior'

  return (
    <div aria-busy={state === 'loading'} className={`page exec ${state === 'loading' ? 'is-loading' : ''}`}>
      <div className="page-header">
        <div>
          <h1>Executive Overview</h1>
          <p>Client Care performance at a glance &middot; {data.selectionLabel}{prior ? ` vs ${priorLabel.toLowerCase()}` : ''}</p>
        </div>
        <span className="badge">Mock data</span>
      </div>

      {state === 'error' && (
        <div className="state-message inline" role="alert">
          Latest refresh failed; showing the previous result. <button type="button" className="link-button" onClick={onRetry}>Retry</button>
        </div>
      )}

      {data.empty ? (
        <div className="state-message" role="status">No contacts match the selected filters. Adjust or reset the filters to continue.</div>
      ) : (
        <>
          <section className="exec-readout" aria-label="Executive readout">
            <div className="brief-label">
              <small>Executive Summary</small>
              <strong>Executive Readout</strong>
            </div>
            <p>{data.insights.text}</p>
          </section>

          <section className="kpi-grid eight" aria-label="Executive KPI snapshot">
            <KpiCard
              className="span-3"
              label="Contacts Offered"
              value={fmtInt(current.offered)}
              note="Total contacts in period"
              comparison={pctComparison(compareLabel, current.offered, prior?.offered, fmtInt, 'neutral')}
              spark={spark((p) => p.offered)}
              question="How much work are we handling?"
            />
            <KpiCard
              className="span-3"
              label="Contacts Handled"
              value={fmtInt(current.handled)}
              note="Answered or responded to"
              comparison={pctComparison(compareLabel, current.handled, prior?.handled, fmtInt, 'neutral')}
              spark={spark((p) => p.handled)}
              question="How much of that work did advisors complete?"
            />
            <KpiCard
              className="span-3"
              label="Handle Rate"
              value={fmtPct(current.handleRate)}
              note="Handled ÷ Offered"
              comparison={unitComparison(compareLabel, current.handleRate, prior?.handleRate, fmtPct, 'higher', ' pts', 1)}
              spark={spark((p) => p.handleRate)}
              question="Are we keeping up with demand?"
            />
            <KpiCard
              className="span-3"
              label="Service Level"
              value={fmtPct(current.serviceLevel)}
              note={`Target ${SERVICE_LEVEL_TARGET}%`}
              status={{ level: slStatus, label: SL_LABEL[slStatus] }}
              comparison={unitComparison(compareLabel, current.serviceLevel, prior?.serviceLevel, fmtPct, 'higher', ' pts', 1)}
              spark={spark((p) => p.serviceLevel)}
              question="Are clients reaching an advisor quickly enough?"
            />
            <KpiCard
              className="span-3"
              label="Average Handle Time"
              value={fmtDuration(current.aht)}
              note="Per handled contact"
              comparison={unitComparison(compareLabel, current.aht, prior?.aht, fmtDuration, 'lower', ' sec', 0)}
              spark={spark((p) => p.aht)}
              question="How long does each client contact take?"
            />
            <KpiCard
              className="span-3"
              label="After Call Work"
              value={fmtSeconds(current.acw)}
              note="Wrap-up per handled contact"
              comparison={unitComparison(compareLabel, current.acw, prior?.acw, fmtSeconds, 'lower', ' sec', 0)}
              spark={spark((p) => p.acw)}
              question="How much time follows each contact?"
            />
            <KpiCard
              className="span-3"
              label="NPS"
              value={nps === null ? 'N/A' : nps.toFixed(0)}
              note="Promoters minus detractors"
              comparison={unitComparison(compareLabel, nps, prior?.nps, (n) => n.toFixed(0), 'higher', ' pts', 0)}
              spark={spark((p) => p.nps)}
              question="Would clients recommend us?"
            />
            <KpiCard
              className="span-3"
              label="OSAT"
              value={osat === null ? 'N/A' : `${osat.toFixed(1)} / 10`}
              note="Overall satisfaction"
              comparison={unitComparison(compareLabel, osat, prior?.osat, (n) => n.toFixed(1), 'higher', '', 1)}
              spark={spark((p) => p.osat)}
              question="Are clients satisfied with their contact?"
            />
          </section>

          <SectionTitle title="Volume">How much work are we getting, and are we keeping up?</SectionTitle>
          <div className="exec-row hero">
            <Panel
              title="Volume Offered vs Handled"
              subtitle="Spikes, staffing impact, and missed demand"
              className="exec-hero"
              action={
                <div className="exec-hero-action">
                  <dl className="exec-stats">
                    <div>
                      <dt>Offered</dt>
                      <dd>{fmtInt(current.offered)}</dd>
                    </div>
                    <div>
                      <dt>Handled</dt>
                      <dd>{fmtInt(current.handled)}</dd>
                    </div>
                    <div>
                      <dt>Gap</dt>
                      <dd>
                        {fmtInt(current.unhandled)} <small>({fmtPct((current.unhandled / current.offered) * 100)} of offered)</small>
                      </dd>
                    </div>
                    <div>
                      <dt>Offered {compareLabel.toLowerCase()}</dt>
                      <dd>{prior ? <MiniChange delta={((current.offered - prior.offered) / prior.offered) * 100} digits={1} better="neutral" /> : 'N/A'}</dd>
                    </div>
                  </dl>
                  <SegmentedControl label="Trend granularity" options={VOLUME_VIEWS} value={volumeView} onChange={setVolumeView} />
                </div>
              }
            >
              <VolumeTrendChart points={volumeView === 'Week' ? data.trendWeek : data.trendMonth} />
              <p className="chart-note">Shaded band is the gap between contacts offered and handled. Trend ends at the last complete week or month of the selection.</p>
            </Panel>
            <Panel title="Handle Rate Trend" subtitle="Capacity performance and resiliency (Handled ÷ Offered)">
              <HandleRateChart points={volumeView === 'Week' ? data.trendWeek : data.trendMonth} />
            </Panel>
          </div>

          <SectionTitle title="Business Mix & Contact Drivers">Where is the work coming from, and why are clients contacting us?</SectionTitle>
          <div className="exec-row drivers">
            <Panel
              title="Volume by Division"
              subtitle="Contact volume and % contribution"
              action={<SegmentedControl label="Division view" options={DIVISION_VIEWS} value={divisionView} onChange={setDivisionView} />}
            >
              {divisionView === 'Current Period' ? <DivisionBarChart rows={data.divisions} /> : <DivisionTrendChart points={data.divisionTrend} />}
            </Panel>
            <Panel title="Top Contact Reasons" subtitle="Top 10 by volume and % share">
              <ContactReasonChart rows={data.reasons} />
            </Panel>
            <Panel title="Contact Reasons Trend" subtitle={`Change vs ${priorLabel.toLowerCase()}`}>
              <ReasonMovers rows={data.reasonMovers} priorLabel={priorLabel} />
            </Panel>
          </div>

          <SectionTitle title="Operational Efficiency">Are we handling it efficiently?</SectionTitle>
          <div className="exec-row two">
            <Panel title="Service Level Trend" subtitle={`Monthly against the ${SERVICE_LEVEL_TARGET}% target`}>
              <ServiceLevelChart points={trendMonth} />
            </Panel>
            <Panel title="Handle Time Trend" subtitle="AHT (left axis) and ACW (right axis), monthly">
              <HandleTimeChart points={trendMonth} />
            </Panel>
          </div>

          <SectionTitle title="Customer Experience">Are clients happy?</SectionTitle>
          <div className="exec-row three">
            <Panel title="NPS Trend" subtitle="Monthly">
              <ScoreTrendChart points={trendMonth} metric="nps" />
            </Panel>
            <Panel title="OSAT Trend" subtitle="Monthly, out of 10">
              <ScoreTrendChart points={trendMonth} metric="osat" />
            </Panel>
            <Panel title="Client Experience Movement" subtitle={`Current vs ${priorLabel.toLowerCase()}`}>
              <div className="table-wrap">
                <table className="exec-movement">
                  <thead>
                    <tr>
                      <th scope="col">Metric</th>
                      <th scope="col" className="num">Current</th>
                      <th scope="col" className="num">Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">NPS</th>
                      <td className="num">{nps === null ? 'N/A' : nps.toFixed(0)}</td>
                      <td className="num"><MiniChange delta={nps !== null && prior?.nps != null ? nps - prior.nps : null} digits={0} better="higher" /></td>
                    </tr>
                    <tr>
                      <th scope="row">OSAT</th>
                      <td className="num">{osat === null ? 'N/A' : osat.toFixed(1)}</td>
                      <td className="num"><MiniChange delta={osat !== null && prior?.osat != null ? osat - prior.osat : null} digits={1} better="higher" /></td>
                    </tr>
                    <tr>
                      <th scope="row">Average QA Score</th>
                      <td className="num">{current.avgQa === null ? 'N/A' : current.avgQa.toFixed(1)}</td>
                      <td className="num"><MiniChange delta={current.avgQa !== null && prior?.avgQa != null ? current.avgQa - prior.avgQa : null} digits={1} better="higher" /></td>
                    </tr>
                    <tr>
                      <th scope="row">Overall Exceeds Expectations Rate</th>
                      <td className="num">{current.exceedsPct === null ? 'N/A' : fmtPct(current.exceedsPct)}</td>
                      <td className="num"><MiniChange delta={current.exceedsPct !== null && prior?.exceedsPct != null ? current.exceedsPct - prior.exceedsPct : null} digits={1} better="higher" /></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="chart-note">Movement is the change versus the {priorLabel.toLowerCase()}.</p>
            </Panel>
          </div>

          <SectionTitle title="Quality & Service Health">Are we providing quality service?</SectionTitle>
          <div className="exec-row quality">
            <KpiCard
              label="Exceeds Expectations %"
              value={current.exceedsPct === null ? 'N/A' : fmtPct(current.exceedsPct)}
              note="QA evaluations with an Overall QA of Yes"
              comparison={unitComparison(compareLabel, current.exceedsPct, prior?.exceedsPct, fmtPct, 'higher', ' pts', 1)}
              spark={spark((p) => p.exceedsPct)}
              question="Is the service we deliver meeting the standard clients experience?"
            />
            <KpiCard
              label="Average QA Score"
              value={current.avgQa === null ? 'N/A' : current.avgQa.toFixed(1)}
              note="Average across QA evaluations, 0-135 scale"
              comparison={unitComparison(compareLabel, current.avgQa, prior?.avgQa, (n) => n.toFixed(1), 'higher', '', 1)}
              spark={spark((p) => p.avgQa)}
              question="How well are advisors scoring on quality assessments?"
            />
            <Panel title="Quality Trend" subtitle="Exceeds Expectations % (left) and Average QA Score (right), monthly">
              <QualityTrendChart points={trendMonth} />
            </Panel>
          </div>
        </>
      )}

      <Footer meta={data.meta} definitions={EXEC_DEFINITIONS} />
    </div>
  )
}
