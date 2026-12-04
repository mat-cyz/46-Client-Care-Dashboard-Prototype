import type { DatasetMeta } from './dashboard'
import type { Division } from '../data/executiveData'

export interface ExecFilters {
  teams: string[]
  // Selected ISO dates (YYYY-MM-DD) from the Year > Month > Date hierarchy.
  dates: string[]
  channels: string[]
  divisions: string[]
  reasons: string[]
}

// Summable measures for a slice of contacts; ratios are derived with `derive` in the service.
export interface ExecTotals {
  offered: number
  handled: number
  slMet: number
  handleSec: number
  acwSec: number
  npsResp: number
  promoters: number
  detractors: number
  osatResp: number
  osatSum: number
  qaEvals: number
  qaExceeds: number
  qaCritical: number
  qaScoreSum: number
}

export interface ExecMetrics {
  offered: number
  handled: number
  unhandled: number
  handleRate: number
  serviceLevel: number
  aht: number
  acw: number
  nps: number | null
  osat: number | null
  exceedsPct: number | null
  // Average QA score on the 0-135 scale.
  avgQa: number | null
}

export interface ExecTrendPoint extends ExecMetrics {
  label: string
  // Gap between offered and handled as a share of offered.
  gapPct: number
  // Change in offered volume versus the previous point in the series.
  offeredChange: number | null
}

export interface DivisionRow {
  division: Division
  offered: number
  share: number
  handleRate: number
  change: number | null
}

export interface ReasonRow {
  reason: string
  offered: number
  share: number
  change: number | null
}

export interface DivisionTrendPoint {
  label: string
  values: Record<Division, number>
}

export interface ExecInsights {
  asOf: string
  text: string
}

export interface ExecDashboardData {
  empty: boolean
  current: ExecMetrics
  // Null when the preceding period falls before the start of the data.
  prior: ExecMetrics | null
  priorLabel: string
  trendWeek: ExecTrendPoint[]
  trendMonth: ExecTrendPoint[]
  divisions: DivisionRow[]
  divisionTrend: DivisionTrendPoint[]
  reasons: ReasonRow[]
  reasonMovers: ReasonRow[]
  insights: ExecInsights
  selectionLabel: string
  meta: DatasetMeta
}
