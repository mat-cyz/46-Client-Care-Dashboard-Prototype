import { MONTHS } from '../data/constants'
import {
  CONTACT_REASONS,
  DIVISIONS,
  MEASURE_COUNT,
  SERVICE_LEVEL_NEAR,
  SERVICE_LEVEL_TARGET,
  EXEC_TEAMS,
  getExecFacts,
} from '../data/executiveData'
import type { Division } from '../data/executiveData'
import { DATA_END, DATA_START, addDays, daysBetween, datasetMeta } from '../data/mockData'
import { describeSelection } from '../utils/dateSelection'
import type {
  DivisionRow,
  DivisionTrendPoint,
  ExecDashboardData,
  ExecFilters,
  ExecInsights,
  ExecMetrics,
  ExecTrendPoint,
  ReasonRow,
} from '../types/executive'

export interface ExecDataAdapter {
  getExecutiveData(filters: ExecFilters, signal?: AbortSignal): Promise<ExecDashboardData>
}

const K = MEASURE_COUNT
const WEEK_WINDOW = 26
const MONTH_WINDOW = 12
const TOP_REASONS = 10

export type ServiceLevelStatus = 'good' | 'warn' | 'bad'

export function serviceLevelStatus(serviceLevel: number): ServiceLevelStatus {
  return serviceLevel >= SERVICE_LEVEL_TARGET ? 'good' : serviceLevel >= SERVICE_LEVEL_TARGET - SERVICE_LEVEL_NEAR ? 'warn' : 'bad'
}

interface Calendar {
  dayCount: number
  dayMonth: Int8Array
  dayWeek: Int16Array
  monthFirstDay: number[]
  monthLastDay: number[]
  weekCount: number
}

let calendarCache: Calendar | null = null

function calendar(): Calendar {
  if (calendarCache) return calendarCache
  const days = daysBetween(DATA_START, DATA_END) + 1
  const dayMonth = new Int8Array(days)
  const dayWeek = new Int16Array(days)
  const monthFirstDay: number[] = []
  const monthLastDay: number[] = []
  for (let d = 0; d < days; d++) {
    const date = addDays(DATA_START, d)
    const mi = (Number(date.slice(0, 4)) - 2024) * 12 + Number(date.slice(5, 7)) - 1 - 11
    dayMonth[d] = mi
    // Weeks run Monday to Sunday; DATA_START is a Sunday, so day 0 sits alone in week 0.
    dayWeek[d] = Math.floor((d + 6) / 7)
    if (monthFirstDay[mi] === undefined) monthFirstDay[mi] = d
    monthLastDay[mi] = d
  }
  calendarCache = { dayCount: days, dayMonth, dayWeek, monthFirstDay, monthLastDay, weekCount: dayWeek[days - 1] + 1 }
  return calendarCache
}

const monthLabel = (mi: number) => {
  const absolute = mi + 11
  return `${MONTHS[absolute % 12]} ${String(2024 + Math.floor(absolute / 12)).slice(2)}`
}

function metrics(t: ArrayLike<number>): ExecMetrics {
  const [offered, handled, slMet, handleSec, acwSec, npsResp, promoters, detractors, osatResp, osatSum, qaEvals, qaExceeds, , qaScoreSum] = Array.from(t)
  return {
    offered,
    handled,
    unhandled: offered - handled,
    handleRate: offered ? (handled / offered) * 100 : 0,
    serviceLevel: offered ? (slMet / offered) * 100 : 0,
    aht: handled ? handleSec / handled : 0,
    acw: handled ? acwSec / handled : 0,
    nps: npsResp ? ((promoters - detractors) / npsResp) * 100 : null,
    osat: osatResp ? osatSum / 10 / osatResp : null,
    exceedsPct: qaEvals ? (qaExceeds / qaEvals) * 100 : null,
    avgQa: qaEvals ? qaScoreSum / qaEvals : null,
  }
}

function sumSlices(acc: Float64Array, slices: number[]) {
  const total = new Float64Array(K)
  for (const slice of slices) for (let k = 0; k < K; k++) total[k] += acc[slice * K + k]
  return total
}

const pctChange = (current: number, previous: number) => (previous ? ((current - previous) / previous) * 100 : null)

function trendPoints(labels: string[], series: Float64Array[]): ExecTrendPoint[] {
  return series.map((totals, index) => {
    const m = metrics(totals)
    const previous = index > 0 ? series[index - 1][0] : 0
    return {
      ...m,
      label: labels[index],
      gapPct: m.offered ? (m.unhandled / m.offered) * 100 : 0,
      offeredChange: index > 0 ? pctChange(m.offered, previous) : null,
    }
  })
}

const signed = (value: number, unit: string, digits = 1) => `${Math.abs(value).toFixed(digits)}${unit}`
const points = (value: number) => `${Math.round(Math.abs(value))} point${Math.round(Math.abs(value)) === 1 ? '' : 's'}`

// Rule-based stand-in for the Power BI smart narrative.
function buildInsights(
  current: ExecMetrics,
  prior: ExecMetrics | null,
  priorLabel: string,
  divisions: DivisionRow[],
  movers: ReasonRow[],
  selection: string,
): ExecInsights {
  const sentences: string[] = []
  const priorText = priorLabel.toLowerCase()

  const volumeChange = prior ? pctChange(current.offered, prior.offered) : null
  if (prior && volumeChange !== null) {
    if (Math.abs(volumeChange) < 0.5) {
      sentences.push(`Contact volume was flat versus the ${priorText} at ${current.offered.toLocaleString('en-US')} contacts.`)
    } else {
      const direction = volumeChange > 0 ? 1 : -1
      const drivers = divisions
        .filter((d) => d.change !== null && Math.sign(d.change) === direction)
        .map((d) => ({ division: d.division, delta: d.offered - d.offered / (1 + (d.change ?? 0) / 100) }))
        .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
        .slice(0, 2)
        .map((d) => d.division)
      sentences.push(`Contact volume ${direction > 0 ? 'increased' : 'decreased'} ${signed(volumeChange, '%')} versus the ${priorText}${drivers.length ? `, driven primarily by ${drivers.join(' and ')}` : ''}.`)
    }
  } else {
    sentences.push(`Contact volume totaled ${current.offered.toLocaleString('en-US')} for ${selection}.`)
  }

  const status = serviceLevelStatus(current.serviceLevel)
  const slText =
    status === 'good'
      ? `Service Level ${prior && serviceLevelStatus(prior.serviceLevel) === 'good' ? 'remained above' : 'is above'} target at ${current.serviceLevel.toFixed(1)}%`
      : `Service Level is ${status === 'warn' ? 'near' : 'below'} target at ${current.serviceLevel.toFixed(1)}% (target ${SERVICE_LEVEL_TARGET}%)`
  if (current.nps !== null && prior?.nps != null) {
    const delta = current.nps - prior.nps
    sentences.push(`${slText}, while NPS ${Math.abs(delta) < 0.5 ? 'was unchanged at' : `${delta > 0 ? 'increased' : 'decreased'} ${points(delta)} to`} ${current.nps.toFixed(0)}.`)
  } else {
    sentences.push(`${slText}.`)
  }

  const byChange = [...movers].sort((a, b) => (b.change ?? 0) - (a.change ?? 0))
  const riser = byChange.find((m) => (m.change ?? 0) >= 3 && m.share >= 2)
  const decliner = [...byChange].reverse().find((m) => (m.change ?? 0) <= -3 && m.share >= 2)
  if (riser && decliner) sentences.push(`${decliner.reason} contacts declined ${signed(decliner.change ?? 0, '%', 0)}, though ${riser.reason} contacts increased ${signed(riser.change ?? 0, '%', 0)}.`)
  else if (riser) sentences.push(`${riser.reason} contacts increased ${signed(riser.change ?? 0, '%', 0)}.`)
  else if (decliner) sentences.push(`${decliner.reason} contacts declined ${signed(decliner.change ?? 0, '%', 0)}.`)

  if (current.exceedsPct !== null && prior?.exceedsPct != null) {
    const delta = current.exceedsPct - prior.exceedsPct
    sentences.push(`Quality ${Math.abs(delta) < 0.05 ? 'held steady' : delta > 0 ? 'improved' : 'slipped'}: Exceeds Expectations is ${current.exceedsPct.toFixed(1)}%${Math.abs(delta) < 0.05 ? '' : ` (${delta > 0 ? 'up' : 'down'} ${signed(delta, ' pts')})`}.`)
  }

  return { asOf: datasetMeta.dataThrough, text: sentences.join(' ') }
}

function buildExecutiveData(filters: ExecFilters): ExecDashboardData {
  const facts = getExecFacts()
  const cal = calendar()

  const vendorOk = EXEC_TEAMS.map((team) => filters.teams.includes(team))
  const channelOk = ['Phone', 'Email', 'Chat'].map((c) => filters.channels.includes(c))
  const divisionOk = DIVISIONS.map((d) => filters.divisions.includes(d))
  const reasonOk = CONTACT_REASONS.map((r) => filters.reasons.includes(r))

  const dayAcc = new Float64Array(cal.dayCount * K)
  const divisionAcc = new Float64Array(cal.dayCount * DIVISIONS.length * K)
  const reasonAcc = new Float64Array(cal.dayCount * CONTACT_REASONS.length * K)

  for (let i = 0; i < facts.count; i++) {
    if (!vendorOk[facts.vendor[i]] || !channelOk[facts.channel[i]] || !divisionOk[facts.division[i]] || !reasonOk[facts.reason[i]]) continue
    const d = facts.day[i]
    const dayBase = d * K
    const divisionBase = (d * DIVISIONS.length + facts.division[i]) * K
    const reasonBase = (d * CONTACT_REASONS.length + facts.reason[i]) * K
    const source = i * K
    for (let k = 0; k < K; k++) {
      const value = facts.values[source + k]
      dayAcc[dayBase + k] += value
      divisionAcc[divisionBase + k] += value
      reasonAcc[reasonBase + k] += value
    }
  }

  // Month and week totals (for the trends) are rolled up from the daily totals.
  const monthCount = cal.dayMonth[cal.dayCount - 1] + 1
  const monthAcc = new Float64Array(monthCount * K)
  const monthDivisionOffered = new Float64Array(monthCount * DIVISIONS.length)
  const weekAcc = new Float64Array(cal.weekCount * K)
  for (let d = 0; d < cal.dayCount; d++) {
    for (let k = 0; k < K; k++) {
      monthAcc[cal.dayMonth[d] * K + k] += dayAcc[d * K + k]
      weekAcc[cal.dayWeek[d] * K + k] += dayAcc[d * K + k]
    }
    for (let dv = 0; dv < DIVISIONS.length; dv++) monthDivisionOffered[cal.dayMonth[d] * DIVISIONS.length + dv] += divisionAcc[(d * DIVISIONS.length + dv) * K]
  }

  const selected = [...new Set(filters.dates.map((date) => daysBetween(DATA_START, date)))].filter((d) => d >= 0 && d < cal.dayCount).sort((a, b) => a - b)

  const emptyMetrics = metrics(new Float64Array(K))
  const selectionLabel = describeSelection(filters.dates)
  const currentTotals = sumSlices(dayAcc, selected)

  if (!selected.length || currentTotals[0] === 0) {
    return {
      empty: true,
      current: emptyMetrics,
      prior: null,
      priorLabel: 'Prior period',
      trendWeek: [],
      trendMonth: [],
      divisions: [],
      divisionTrend: [],
      reasons: [],
      reasonMovers: [],
      insights: { asOf: datasetMeta.dataThrough, text: '' },
      selectionLabel,
      meta: datasetMeta,
    }
  }

  const monthComplete = (mi: number) => {
    const last = addDays(DATA_START, cal.monthLastDay[mi])
    return addDays(last, 1).slice(5, 7) !== last.slice(5, 7)
  }
  const monthLength = (mi: number) => cal.monthLastDay[mi] - cal.monthFirstDay[mi] + 1

  // Whole months compare with the same number of months before them (one month -> the month before).
  // A month still in progress compares with the same number of days at the start of that earlier month.
  // Any other selection compares with the same span of days immediately before its first day.
  const selectedMonths = [...new Set(selected.map((d) => cal.dayMonth[d]))]
  const wholeMonths = selectedMonths.every((mi) => selected.filter((d) => cal.dayMonth[d] === mi).length === monthLength(mi))
  let priorDays: number[]
  if (wholeMonths) {
    const span = selectedMonths[selectedMonths.length - 1] - selectedMonths[0] + 1
    priorDays = selectedMonths.flatMap((mi) => {
      const before = mi - span
      if (before < 0) return [-1]
      const length = monthComplete(mi) ? monthLength(before) : Math.min(monthLength(mi), monthLength(before))
      return Array.from({ length }, (_, i) => cal.monthFirstDay[before] + i)
    })
  } else {
    const span = selected[selected.length - 1] - selected[0] + 1
    priorDays = selected.map((d) => d - span)
  }
  const hasPrior = priorDays.every((d) => d >= 0)
  const priorLabel = wholeMonths && selectedMonths.length === 1 ? 'Prior month' : 'Prior period'

  const current = metrics(currentTotals)
  const prior = hasPrior ? metrics(sumSlices(dayAcc, priorDays)) : null

  // Trends show complete months and weeks only, so a month in progress does not read as a drop.
  const lastSelectedMonth = cal.dayMonth[selected[selected.length - 1]]
  const anchor = monthComplete(lastSelectedMonth) ? lastSelectedMonth : Math.max(0, lastSelectedMonth - 1)
  const monthIndexes = Array.from({ length: Math.min(MONTH_WINDOW, anchor + 1) }, (_, i) => anchor - Math.min(MONTH_WINDOW, anchor + 1) + 1 + i)
  const trendMonth = trendPoints(monthIndexes.map(monthLabel), monthIndexes.map((mi) => monthAcc.slice(mi * K, (mi + 1) * K)))

  const anchorEndDay = cal.monthLastDay[anchor]
  const dayCount = new Int8Array(cal.weekCount)
  for (let d = 0; d <= anchorEndDay; d++) dayCount[cal.dayWeek[d]]++
  const weekIndexes: number[] = []
  for (let wi = 0; wi < cal.weekCount; wi++) if (dayCount[wi] === 7) weekIndexes.push(wi)
  const windowWeeks = weekIndexes.slice(-WEEK_WINDOW)
  const trendWeek = trendPoints(
    windowWeeks.map((wi) => {
      const date = addDays(DATA_START, wi * 7 - 6)
      return `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`
    }),
    windowWeeks.map((wi) => weekAcc.slice(wi * K, (wi + 1) * K)),
  )

  const divisionSlices = (index: number, days: number[]) => sumSlices(divisionAcc, days.map((d) => d * DIVISIONS.length + index))
  const divisions: DivisionRow[] = DIVISIONS.map((division, index) => {
    const m = metrics(divisionSlices(index, selected))
    const before = hasPrior ? divisionSlices(index, priorDays)[0] : 0
    return { division, offered: m.offered, share: current.offered ? (m.offered / current.offered) * 100 : 0, handleRate: m.handleRate, change: hasPrior ? pctChange(m.offered, before) : null }
  })
    .filter((row) => row.offered > 0)
    .sort((a, b) => b.offered - a.offered)

  const divisionTrend: DivisionTrendPoint[] = monthIndexes.map((mi) => ({
    label: monthLabel(mi),
    values: Object.fromEntries(DIVISIONS.map((division, index) => [division, monthDivisionOffered[mi * DIVISIONS.length + index]])) as Record<Division, number>,
  }))

  const reasonSlices = (index: number, days: number[]) => sumSlices(reasonAcc, days.map((d) => d * CONTACT_REASONS.length + index))
  const reasons: ReasonRow[] = CONTACT_REASONS.map((reason, index) => {
    const offered = reasonSlices(index, selected)[0]
    return { reason: reason as string, offered, share: (offered / current.offered) * 100, change: hasPrior ? pctChange(offered, reasonSlices(index, priorDays)[0]) : null }
  })
    .filter((row) => row.offered > 0)
    .sort((a, b) => b.offered - a.offered)
    .slice(0, TOP_REASONS)
  // Movers keep the volume order of Top Contact Reasons so the two visuals line up row by row.
  const reasonMovers = hasPrior ? reasons.filter((r) => r.change !== null) : []

  return {
    empty: false,
    current,
    prior,
    priorLabel,
    trendWeek,
    trendMonth,
    divisions,
    divisionTrend,
    reasons,
    reasonMovers,
    insights: buildInsights(current, prior, priorLabel, divisions, reasonMovers, selectionLabel),
    selectionLabel,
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

// Swap for a Genesys / Salesforce / Medallia gold-layer API without touching the UI.
export class MockExecAdapter implements ExecDataAdapter {
  async getExecutiveData(filters: ExecFilters, signal?: AbortSignal) {
    await delay(150, signal)
    return buildExecutiveData(filters)
  }
}

export const execDataAdapter: ExecDataAdapter = new MockExecAdapter()
