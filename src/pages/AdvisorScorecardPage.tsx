import { useState } from 'react'
import { ArrowDown, ArrowUp, MessageSquareText, Minus, Star } from 'lucide-react'
import { DIMENSIONS, QA_TARGET } from '../data/constants'
import { NPS_ATTRIBUTES, NPS_TARGET, OSAT_TARGET, TREND_WEEKS } from '../data/scorecardData'
import type { ScorecardData, ScorecardMetrics } from '../types/scorecard'
import { fmtInt } from '../utils/format'
import { BarTip } from '../components/BarTip'
import { Footer } from '../components/Footer'
import { InfoTip } from '../components/InfoTip'
import { VarianceChip } from '../components/KpiCard'
import type { KpiComparison } from '../components/KpiCard'
import { Panel } from '../components/Panel'
import { ScorecardTrendChart } from '../components/ScorecardCharts'
import { SegmentedControl } from '../components/SegmentedControl'

type LoadState = 'loading' | 'loaded' | 'error'
type Change = KpiComparison['change']
type Better = 'higher' | 'lower' | 'neutral'

const TREND_VIEWS = ['NPS', 'OSAT', 'Quality'] as const

const SCORECARD_DEFINITIONS = [
  ['NPS Score', '% of promoters (ratings 9-10) minus % of detractors (ratings 0-6) among valid survey responses. Target: 70.'],
  ['OSAT Score', 'Satisfaction score from 0 to 100: the share of valid survey responses that are satisfied. Target: 85.'],
  ['QA Score', 'Average Quality Assessment score across completed evaluations, from 0 to 135. Target: 80.'],
  ['QA Exceeds Expectations', 'Evaluations with a QA score above 100.'],
  ['Team Score', 'The same metric calculated for all Camelia team advisors under the selected filters.'],
  ['Average Handle Time (AHT)', 'Average talk time plus hold time plus after call work (ACW) for phone calls.'],
  ['Calls per Hour', 'Phone calls handled per voice-staffed hour.'],
  ['Availability %', 'Share of logged-in time spent in Available status. Not affected by the channel filter.'],
  ['FCR %', 'First contact resolution: share of handled contacts resolved at first contact.'],
  ['Transfers %', 'Share of handled contacts transferred to another team.'],
  ['Escalation Rate %', 'Share of handled contacts escalated beyond first-line support.'],
  ['Comparison', 'Prior week is the seven-day week (Monday to Sunday) immediately before the selected week.'],
] as const

const fmtNps = (value: number | null) => (value === null ? '\u2014' : `${value < 0 ? '\u2212' : ''}${Math.abs(Math.round(value))}`)
const fmtWhole = (value: number | null) => (value === null ? '\u2014' : String(Math.round(value)))
const fmtScoreValue = (value: number | null) => (value === null ? '\u2014' : value.toFixed(1))
const fmtPercent = (value: number | null) => (value === null ? '\u2014' : `${Math.round(value)}%`)
const fmtOneDecimal = (value: number | null) => (value === null ? '\u2014' : value.toFixed(1))

function fmtDuration(seconds: number | null) {
  if (seconds === null) return '\u2014'
  const total = Math.round(seconds)
  return `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, '0')}s`
}

const fmtDurationChange = (seconds: number) => (seconds < 60 ? `${Math.round(seconds)}s` : fmtDuration(seconds))

function change(current: number | null, prior: number | null | undefined, better: Better, format: (abs: number) => string, epsilon = 0.05): Change {
  if (current === null || prior === null || prior === undefined) return null
  const delta = current - prior
  const direction = Math.abs(delta) < epsilon ? 'flat' : delta > 0 ? 'up' : 'down'
  const good = direction === 'flat' || better === 'neutral' ? null : (direction === 'up') === (better === 'higher')
  return { text: format(Math.abs(delta)), direction, tone: good === null ? 'neutral' : good ? 'good' : 'bad' }
}

function Delta({ value }: { value: Change }) {
  return value ? <VarianceChip change={value} /> : null
}

function Prior({ text }: { text: string }) {
  return <span className="sc-prior">vs. prior <b>{text}</b></span>
}

interface ScoreCardProps {
  label: string
  info: string
  value: string
  status: 'good' | 'bad' | null
  target: string
  deltaChange: Change
  prior: string
  detail: string
  teamLabel: string
  teamValue: string
}

function ScoreCard({ label, info, value, status, target, deltaChange, prior, detail, teamLabel, teamValue }: ScoreCardProps) {
  return (
    <article className="sc-score">
      <header>
        <h3>{label}</h3>
        <InfoTip label={`About ${label}`} text={info} />
      </header>
      <div className="sc-score-main">
        <p className="sc-score-value">{value}</p>
        {status && <span className={`sc-status ${status}`}>{status === 'good' ? 'On target' : 'Below target'}</span>}
      </div>
      <p className="sc-target">{target}</p>
      <p className="sc-delta"><Delta value={deltaChange} /><Prior text={prior} /></p>
      <p className="sc-detail">{detail}</p>
      <p className="sc-team">{teamLabel}: <b>{teamValue}</b></p>
    </article>
  )
}

interface BarItem {
  label: string
  value: number | null
  color: string
  tipLines: string[]
}

function BarList({ items, max, format }: { items: BarItem[]; max: number; format: (value: number | null) => string }) {
  return (
    <ul className="sc-bars">
      {items.map((item) => (
        <li key={item.label}>
          <BarTip title={item.label} lines={item.tipLines} className="sc-bar-row">
            <span className="sc-bar-label">{item.label}</span>
            <span className="sc-bar-track" aria-hidden="true">
              <span style={{ width: `${item.value === null ? 0 : Math.min(100, (item.value / max) * 100)}%`, background: item.color }} />
            </span>
            <b>{format(item.value)}</b>
          </BarTip>
        </li>
      ))}
    </ul>
  )
}

const priorLine = (value: string) => `Prior week: ${value}`

const CHANNEL_COLORS = { Phone: '#456A76', Chat: '#B687AC', Email: '#FD625E' } as const
const SEGMENT_COLORS = { talk: '#456A76', hold: '#B59525', acw: '#B687AC' } as const
const CATEGORY_COLORS = ['#456A76', '#3599B8', '#B687AC', '#FD625E']
const ATTRIBUTE_COLOR = '#456A76'

function ActivityPanel({ cur, prior }: { cur: ScorecardMetrics; prior: ScorecardMetrics | null }) {
  const max = Math.max(1, ...Object.values(cur.contacts))
  return (
    <Panel title="Activity" subtitle="Contacts handled by channel">
      <ul className="sc-channels">
        {(['Phone', 'Chat', 'Email'] as const).map((channel) => {
          const count = cur.contacts[channel]
          const share = cur.totalContacts ? `${Math.round((count / cur.totalContacts) * 100)}%` : '\u2014'
          const priorCount = prior ? prior.contacts[channel] : null
          const priorShare = prior && prior.totalContacts ? `${Math.round((prior.contacts[channel] / prior.totalContacts) * 100)}%` : '\u2014'
          const diff = priorCount === null ? null : count - priorCount
          const ChangeIcon = diff === null || diff === 0 ? Minus : diff > 0 ? ArrowUp : ArrowDown
          return (
            <li key={channel}>
              <BarTip title={channel} lines={[`${fmtInt(count)} contacts (${share} of total)`, priorLine(priorCount === null ? 'N/A' : `${fmtInt(priorCount)} (${priorShare} of total)`)]} className="sc-channel-row">
                <span className="sc-bar-label">{channel}</span>
                <span className="sc-bar-track" aria-hidden="true">
                  <span style={{ width: `${(count / max) * 100}%`, background: CHANNEL_COLORS[channel] }} />
                </span>
                <span className="sc-channel-labels">
                  <span className="sc-channel-now"><b>{fmtInt(count)}</b> <small>{share}</small></span>
                  <span className="sc-channel-pw">
                    PW: {priorCount === null ? 'N/A' : `${fmtInt(priorCount)} \u00b7 ${priorShare}`}
                    {diff !== null && (
                      <>
                        {' ('}
                        <ChangeIcon size={11} aria-hidden="true" />
                        <span className="sr-only">{diff > 0 ? 'Up ' : diff < 0 ? 'Down ' : 'No change '}</span>
                        {fmtInt(Math.abs(diff))}
                        {')'}
                      </>
                    )}
                  </span>
                </span>
              </BarTip>
            </li>
          )
        })}
      </ul>
      <dl className="sc-stats two">
        <div>
          <dt>Total contacts</dt>
          <dd>
            <strong>{fmtInt(cur.totalContacts)}</strong>
            <Delta value={change(cur.totalContacts, prior?.totalContacts, 'neutral', fmtInt, 0.5)} />
            <Prior text={prior ? fmtInt(prior.totalContacts) : 'N/A'} />
          </dd>
        </div>
        <div>
          <dt>Calls per hour <InfoTip label="About calls per hour" text="Phone calls handled per voice-staffed hour." /></dt>
          <dd>
            <strong>{fmtOneDecimal(cur.callsPerHour)}</strong>
            <Delta value={change(cur.callsPerHour, prior?.callsPerHour, 'higher', (n) => n.toFixed(1))} />
            <Prior text={fmtOneDecimal(prior?.callsPerHour ?? null)} />
          </dd>
        </div>
      </dl>
    </Panel>
  )
}

function EfficiencyPanel({ cur, prior }: { cur: ScorecardMetrics; prior: ScorecardMetrics | null }) {
  const parts = [
    { key: 'talk', label: 'Talk', value: cur.talkSec, prior: prior?.talkSec ?? null },
    { key: 'hold', label: 'Hold', value: cur.holdSec, prior: prior?.holdSec ?? null },
    { key: 'acw', label: 'ACW', value: cur.acwSec, prior: prior?.acwSec ?? null },
  ] as const
  const total = cur.ahtSec ?? 0

  return (
    <Panel title="Efficiency" subtitle="Phone calls only">
      <dl className="sc-stats">
        <div>
          <dt>Phone AHT <InfoTip label="About average handle time" text="Average talk time plus hold time plus after call work (ACW) for phone calls." /></dt>
          <dd>
            <strong>{fmtDuration(cur.ahtSec)}</strong>
            <Delta value={change(cur.ahtSec, prior?.ahtSec, 'lower', fmtDurationChange, 0.5)} />
            <Prior text={fmtDuration(prior?.ahtSec ?? null)} />
          </dd>
        </div>
      </dl>
      <p className="sc-subhead">Average call times</p>
      {total > 0 ? (
        <div className="sc-stack" role="group" aria-label={`Average handle time split: ${parts.map((p) => `${p.label} ${fmtDuration(p.value)}`).join(', ')}`}>
          {parts.map((p) => {
            const share = ((p.value ?? 0) / total) * 100
            return (
              <BarTip
                key={p.key}
                title={p.label}
                lines={[`${fmtDuration(p.value)} (${share.toFixed(1)}% of phone AHT)`, priorLine(fmtDuration(p.prior))]}
                align={p.key === 'talk' ? 'start' : 'end'}
                style={{ width: `${share}%`, background: SEGMENT_COLORS[p.key] }}
              >
                {share >= 8 ? `${share.toFixed(1)}%` : ''}
              </BarTip>
            )
          })}
        </div>
      ) : (
        <p className="chart-note">No phone calls match the selected filters.</p>
      )}
      <ul className="sc-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <i style={{ background: SEGMENT_COLORS[p.key] }} />
            <span>{p.label}</span>
            <b>{fmtDuration(p.value)}</b>
            <Delta value={change(p.value, p.prior, p.key === 'talk' ? 'neutral' : 'lower', fmtDurationChange, 0.5)} />
            <small>prior {fmtDuration(p.prior)}</small>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function WorkContextPanel({ cur, prior }: { cur: ScorecardMetrics; prior: ScorecardMetrics | null }) {
  const rows: { label: string; key: 'availability' | 'fcr' | 'transfers' | 'escalation'; better: Better }[] = [
    { label: 'Availability', key: 'availability', better: 'neutral' },
    { label: 'First contact resolution', key: 'fcr', better: 'higher' },
    { label: 'Transfers', key: 'transfers', better: 'lower' },
    { label: 'Escalation rate', key: 'escalation', better: 'lower' },
  ]
  return (
    <Panel title="Work context" subtitle="Interpret routing metrics in context">
      <div className="table-wrap">
        <table className="sc-table">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col" className="num">Current</th>
              <th scope="col" className="num">Prior</th>
              <th scope="col" className="num">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                <td className="num"><strong>{fmtPercent(cur[row.key])}</strong></td>
                <td className="num">{fmtPercent(prior?.[row.key] ?? null)}</td>
                <td className="num"><Delta value={change(cur[row.key], prior?.[row.key], row.better, (n) => `${n.toFixed(1)} pp`)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

export function AdvisorScorecardPage({ data, state, onRetry }: { data: ScorecardData | null; state: LoadState; onRetry: () => void }) {
  const [trendView, setTrendView] = useState<(typeof TREND_VIEWS)[number]>('NPS')

  if (!data) {
    return state === 'error' ? (
      <div className="state-message" role="alert">
        <p>Advisor scorecard data could not be loaded.</p>
        <button type="button" className="reset-button" onClick={onRetry}>Retry</button>
      </div>
    ) : (
      <div className="state-message" role="status">Loading advisor scorecard...</div>
    )
  }

  const { current: cur, prior, teamMetrics: team } = data
  const target = (value: number | null, goal: number) => (value === null ? null : value >= goal ? 'good' : 'bad')
  const trend = {
    NPS: { metric: 'nps', name: 'NPS', target: NPS_TARGET, format: fmtNps },
    OSAT: { metric: 'osat', name: 'OSAT', target: OSAT_TARGET, format: fmtWhole },
    Quality: { metric: 'qa', name: 'QA Score', target: QA_TARGET, format: fmtWhole },
  } as const
  const view = trend[trendView]

  return (
    <div aria-busy={state === 'loading'} className={`page ${state === 'loading' ? 'is-loading' : ''}`}>
      <div className="page-header sc-header">
        <div>
          <small className="sc-eyebrow">Client Care</small>
          <h1>Advisor Scorecard</h1>
          <p>Provides a quick-glance view of individual advisor performance against targets, the {data.team} team, and the prior week</p>
        </div>
        <div className="sc-period">
          <p><strong>{data.advisor}</strong> | Individual performance</p>
          <p><strong>Week {data.weekNumber}</strong> &middot; {data.weekLabel} &middot; {data.priorWeekLabel ? `Compared with ${data.priorWeekLabel}` : 'No prior week available'}</p>
        </div>
        <span className="badge">Mock data</span>
      </div>

      {state === 'error' && (
        <div className="state-message inline" role="alert">
          Latest refresh failed; showing the previous result. <button type="button" className="link-button" onClick={onRetry}>Retry</button>
        </div>
      )}

      {cur.totalContacts === 0 ? (
        <div className="state-message" role="status">No contacts match the selected filters. Adjust or reset the filters to continue.</div>
      ) : (
        <div className="scorecard">
          <section className="sc-main" aria-label="Client experience and quality">
            <div className="sc-banner">
              <h2>Client experience &amp; quality</h2>
              <span>Your primary measures of success</span>
            </div>

            <div className="sc-kpis">
              <ScoreCard
                label="NPS"
                info={`Promoters (ratings 9-10) minus detractors (ratings 0-6) as a share of valid survey responses. Target: ${NPS_TARGET}.`}
                value={fmtNps(cur.nps)}
                status={target(cur.nps, NPS_TARGET)}
                target={`Target \u2265${NPS_TARGET}`}
                deltaChange={change(cur.nps, prior?.nps, 'higher', (n) => `${Math.round(n)} pts`, 0.5)}
                prior={fmtNps(prior?.nps ?? null)}
                detail={`${cur.npsResponses} valid responses${prior ? ` \u00b7 prior ${prior.npsResponses}` : ''}`}
                teamLabel={`${data.team} Team Score`}
                teamValue={fmtNps(team.nps)}
              />
              <ScoreCard
                label="OSAT"
                info={`Satisfaction score from 0 to 100: the share of valid survey responses that are satisfied. Target: ${OSAT_TARGET}.`}
                value={fmtWhole(cur.osat)}
                status={target(cur.osat, OSAT_TARGET)}
                target={`Target \u2265${OSAT_TARGET}`}
                deltaChange={change(cur.osat, prior?.osat, 'higher', (n) => `${Math.round(n)} pts`, 0.5)}
                prior={fmtWhole(prior?.osat ?? null)}
                detail={`${cur.osatResponses} valid responses${prior ? ` \u00b7 prior ${prior.osatResponses}` : ''}`}
                teamLabel={`${data.team} Team Score`}
                teamValue={fmtWhole(team.osat)}
              />
              <ScoreCard
                label="Quality Assessment"
                info={`Average QA score from 0 to 135. Target: ${QA_TARGET}.`}
                value={fmtScoreValue(cur.qa)}
                status={target(cur.qa, QA_TARGET)}
                target={`Target \u2265${QA_TARGET}`}
                deltaChange={change(cur.qa, prior?.qa, 'higher', (n) => n.toFixed(1))}
                prior={fmtScoreValue(prior?.qa ?? null)}
                detail={`${cur.qaEvals} evaluations${prior ? ` \u00b7 prior ${prior.qaEvals}` : ''}`}
                teamLabel={`${data.team} Team Score`}
                teamValue={fmtScoreValue(team.qa)}
              />
            </div>

            <Panel title="Voice of the Client" className="sc-voice">
              <div className="sc-voice-grid">
                <div className="sc-voice-item">
                  <span className="sc-icon" aria-hidden="true"><MessageSquareText size={26} /></span>
                  <div>
                    <small>NPS survey promoters</small>
                    <p><strong>{cur.promoters}</strong><Delta value={change(cur.promoters, prior?.promoters, 'higher', fmtInt, 0.5)} /><Prior text={prior ? String(prior.promoters) : 'N/A'} /></p>
                    <small>of {cur.npsResponses} NPS survey responses &middot; Ratings 9&ndash;10</small>
                  </div>
                </div>
                <div className="sc-voice-item">
                  <span className="sc-icon" aria-hidden="true"><Star size={26} /></span>
                  <div>
                    <small>QA overall exceeds expectations</small>
                    <p><strong>{cur.qaExceeds}</strong><Delta value={change(cur.qaExceeds, prior?.qaExceeds, 'higher', fmtInt, 0.5)} /><Prior text={prior ? String(prior.qaExceeds) : 'N/A'} /></p>
                    <small>of {cur.qaEvals} QA evaluations</small>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel
              title={`${view.name} trend`}
              subtitle={`Last ${TREND_WEEKS} weeks \u00b7 you vs. ${data.team} team vs. target`}
              action={<SegmentedControl label="Trend metric" options={TREND_VIEWS} value={trendView} onChange={setTrendView} />}
            >
              <ScorecardTrendChart points={data.trend} metric={view.metric} name={view.name} target={view.target} format={view.format} height={160} />
            </Panel>

            <div className="sc-insights">
              <Panel title="NPS insights" subtitle="Positive survey responses by attribute">
                <BarList
                  items={NPS_ATTRIBUTES.map((label, i) => ({
                    label,
                    value: cur.attributes[i],
                    color: ATTRIBUTE_COLOR,
                    tipLines: [
                      `${fmtPercent(cur.attributes[i])} of ${cur.npsResponses} NPS survey responses were positive`,
                      priorLine(fmtPercent(prior?.attributes[i] ?? null)),
                    ],
                  }))}
                  max={100}
                  format={fmtPercent}
                />
                <p className="chart-note">Attribute percentages, not separate NPS scores.</p>
              </Panel>
              <Panel title="Quality insights" subtitle="Category scores &middot; Selected period">
                <BarList
                  items={DIMENSIONS.map((d, i) => ({
                    label: d.label,
                    value: cur.categories[i],
                    color: CATEGORY_COLORS[i],
                    tipLines: [
                      `${fmtPercent(cur.categories[i])} average score across ${cur.qaEvals} QA evaluations`,
                      priorLine(fmtPercent(prior?.categories[i] ?? null)),
                    ],
                  }))}
                  max={120}
                  format={fmtPercent}
                />
                <p className="chart-note">Bars scale to 120% (Exceeds Expectations). Overall score follows QA weighting.</p>
              </Panel>
            </div>
          </section>

          <section className="sc-side" aria-label="Activity and work context">
            <div className="sc-banner light">
              <h2>Activity &amp; work context</h2>
              <span>Supporting context for a complete view</span>
            </div>
            <ActivityPanel cur={cur} prior={prior} />
            <EfficiencyPanel cur={cur} prior={prior} />
            <WorkContextPanel cur={cur} prior={prior} />
          </section>
        </div>
      )}

      <Footer meta={data.meta} definitions={SCORECARD_DEFINITIONS} />
    </div>
  )
}
