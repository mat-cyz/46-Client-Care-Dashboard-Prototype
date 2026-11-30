import { CHANNELS } from '../data/constants'
import { NPS_ATTRIBUTES, TEAM_NAME, TREND_WEEKS, WEEKS, getScorecardData, isoWeek, weekRangeLabel } from '../data/scorecardData'
import { datasetMeta } from '../data/mockData'
import type { ScorecardData, ScorecardFilters, ScorecardMetrics, ScorecardTrendPoint, StaffRow, WeeklyRow } from '../types/scorecard'

export interface ScorecardDataAdapter {
  getScorecardData(filters: ScorecardFilters, signal?: AbortSignal): Promise<ScorecardData>
}

const ratio = (part: number, whole: number) => (whole ? (part / whole) * 100 : null)
const perUnit = (total: number, count: number) => (count ? total / count : null)

function aggregate(rows: WeeklyRow[], staff: StaffRow[]): ScorecardMetrics {
  const sum = (pick: (row: WeeklyRow) => number) => rows.reduce((total, row) => total + pick(row), 0)

  const contacts = Object.fromEntries(CHANNELS.map((channel) => [channel, rows.filter((r) => r.channel === channel).reduce((total, r) => total + r.contacts, 0)])) as ScorecardMetrics['contacts']
  const npsResponses = sum((r) => r.npsResponses)
  const promoters = sum((r) => r.promoters)
  const qaEvals = sum((r) => r.qaEvals)
  const osatResponses = sum((r) => r.osatResponses)
  const total = sum((r) => r.contacts)
  const phoneCalls = contacts.Phone
  const talk = perUnit(sum((r) => r.talkSec), phoneCalls)
  const hold = perUnit(sum((r) => r.holdSec), phoneCalls)
  const acw = perUnit(sum((r) => r.acwSec), phoneCalls)
  const voiceHours = sum((r) => r.voiceHours)
  const qaScore = perUnit(sum((r) => r.qaScoreSum), qaEvals)
  const loggedHours = staff.reduce((t, s) => t + s.loggedHours, 0)

  return {
    nps: ratio(promoters - sum((r) => r.detractors), npsResponses),
    npsResponses,
    promoters,
    osat: ratio(sum((r) => r.osatSatisfied), osatResponses),
    osatResponses,
    qa: qaScore,
    qaEvals,
    qaExceeds: sum((r) => r.qaExceeds),
    attributes: NPS_ATTRIBUTES.map((_, i) => ratio(sum((r) => r.attributes[i]), npsResponses)),
    categories: [0, 1, 2, 3].map((i) => perUnit(sum((r) => r.qaCategorySum[i]), qaEvals)),
    contacts,
    totalContacts: total,
    callsPerHour: voiceHours ? phoneCalls / voiceHours : null,
    ahtSec: talk !== null && hold !== null && acw !== null ? talk + hold + acw : null,
    talkSec: talk,
    holdSec: hold,
    acwSec: acw,
    availability: ratio(staff.reduce((t, s) => t + s.availableHours, 0), loggedHours),
    fcr: ratio(sum((r) => r.fcr), total),
    transfers: ratio(sum((r) => r.transfers), total),
    escalation: ratio(sum((r) => r.escalations), total),
  }
}

function buildScorecardData(filters: ScorecardFilters): ScorecardData {
  const { rows, staff } = getScorecardData()
  const weekIndex = Math.max(0, WEEKS.indexOf(filters.week))

  const byWeek = (week: string) => rows.filter((r) => r.week === week && filters.channels.includes(r.channel))
  const compute = (week: string, advisorOnly: boolean) => {
    const weekRows = byWeek(week)
    const weekStaff = staff.filter((s) => s.week === week)
    return advisorOnly
      ? aggregate(weekRows.filter((r) => r.advisor === filters.advisor), weekStaff.filter((s) => s.advisor === filters.advisor))
      : aggregate(weekRows, weekStaff)
  }

  const week = WEEKS[weekIndex]
  const priorWeek = weekIndex > 0 ? WEEKS[weekIndex - 1] : null

  const trend: ScorecardTrendPoint[] = WEEKS.slice(Math.max(0, weekIndex - TREND_WEEKS + 1), weekIndex + 1).map((w) => {
    const own = compute(w, true)
    const team = compute(w, false)
    return { label: `W${isoWeek(w)}`, nps: own.nps, osat: own.osat, qa: own.qa, teamNps: team.nps, teamOsat: team.osat, teamQa: team.qa }
  })

  return {
    advisor: filters.advisor,
    team: TEAM_NAME,
    weekLabel: weekRangeLabel(week),
    weekNumber: isoWeek(week),
    priorWeekLabel: priorWeek ? weekRangeLabel(priorWeek) : null,
    current: compute(week, true),
    prior: priorWeek ? compute(priorWeek, true) : null,
    teamMetrics: compute(week, false),
    trend,
    meta: datasetMeta,
  }
}

function delay(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}

// Swap for gold-layer APIs (Salesforce, Genesys, Medallia) without touching the UI.
export class MockScorecardAdapter implements ScorecardDataAdapter {
  async getScorecardData(filters: ScorecardFilters, signal?: AbortSignal) {
    await delay(150, signal)
    return buildScorecardData(filters)
  }
}

export const scorecardDataAdapter: ScorecardDataAdapter = new MockScorecardAdapter()
