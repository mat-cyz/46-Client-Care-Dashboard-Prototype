import { CHANNELS } from './constants'
import { CASE_TEAMS } from './caseTypes'
import { datesInYear } from '../utils/dateSelection'
import { DATA_END, DATA_START, addDays, daysBetween, mulberry32 } from './mockData'
import type { ExecFilters } from '../types/executive'

export const EXEC_TEAMS = ['Camelia', 'T-Tec'] as const
export const EXEC_CHANNELS = CHANNELS
export const DIVISIONS = ['Fashion', 'Fragrance & Beauty', 'Watches & Fine Jewelry', 'E-Commerce'] as const
export const CONTACT_REASONS = [
  'Order Tracking',
  'Product Inquiry',
  'Returns',
  'Repairs',
  'Product Availability',
  'Shipping Delay',
  'Order Change / Cancel',
  'Boutique Information',
  'Payment & Billing',
  'Gift & Personalization',
  'Client Account',
  'Product Care',
] as const

export type Division = (typeof DIVISIONS)[number]
export type ContactReason = (typeof CONTACT_REASONS)[number]

export const DIVISION_COLORS: Record<Division, string> = {
  Fashion: '#0F1934',
  'Fragrance & Beauty': '#B887AD',
  'Watches & Fine Jewelry': '#8AD4EB',
  'E-Commerce': '#FD625E',
}

export const SERVICE_LEVEL_TARGET = 80
// Service Level within this many points below target is shown as "near target".
export const SERVICE_LEVEL_NEAR = 3

export const MEASURES = [
  'offered',
  'handled',
  'slMet',
  'handleSec',
  'acwSec',
  'npsResp',
  'promoters',
  'detractors',
  'osatResp',
  'osatSum',
  'qaEvals',
  'qaExceeds',
  'qaCritical',
  'qaScoreSum',
] as const

export const MEASURE_COUNT = MEASURES.length

// Columnar fact table at day x vendor x channel x division x reason grain; `values` holds MEASURE_COUNT numbers per row.
export interface ExecFacts {
  count: number
  day: Int16Array
  vendor: Uint8Array
  channel: Uint8Array
  division: Uint8Array
  reason: Uint8Array
  values: Int32Array
}

const VENDOR_SHARE = [0.55, 0.45]
const CHANNEL_WEIGHT = [45, 25, 30]
const DIVISION_WEIGHT = [30, 22, 14, 34]
// Monthly compound growth in contact volume by division (same order as DIVISIONS).
const DIVISION_GROWTH = [0.006, 0.001, -0.002, 0.01]
const DIVISION_CHANNEL_SKEW = [
  [1, 1, 1],
  [0.9, 0.8, 1.3],
  [1.4, 1.1, 0.6],
  [0.7, 1.3, 1.4],
]
// Rows follow DIVISIONS, columns follow CONTACT_REASONS.
const REASON_WEIGHT = [
  [6, 16, 18, 6, 18, 4, 3, 10, 3, 6, 4, 6],
  [8, 24, 12, 1, 22, 6, 4, 4, 4, 8, 3, 4],
  [5, 16, 6, 34, 10, 3, 2, 6, 3, 4, 3, 8],
  [26, 8, 14, 3, 6, 20, 10, 1, 8, 2, 6, 2],
]
const REASON_PROMOTER_SHIFT = [-0.03, 0.06, -0.04, -0.08, 0.02, -0.12, -0.03, 0.05, -0.02, 0.07, 0.01, 0.03]
const REASON_AHT_FACTOR = [0.85, 1, 1.1, 1.3, 0.9, 1, 1.05, 0.7, 1.15, 1.1, 0.9, 1.05]
const DIVISION_PROMOTER_SHIFT = [0, 0.02, 0.03, -0.03]
const CHANNEL_AHT = [640, 420, 560]
const CHANNEL_ACW = [55, 25, 35]
const CHANNEL_WITHIN_SL = [0, 0.05, 0.02]
const MONTH_VOLUME = [0.92, 0.88, 0.95, 1, 1, 1, 0.95, 0.92, 1, 1.05, 1.12, 1.18]

const DAYS = daysBetween(DATA_START, DATA_END) + 1
// The November 2026 mock story (repairs up, returns down) is pinned to that month so extending the data does not move it.
const STORY_MONTH = 23
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function reasonFactor(reason: number, mi: number, month: number) {
  const holiday = month === 10 ? 1 : month === 11 ? 2 : 0
  const latest = mi === STORY_MONTH
  switch (CONTACT_REASONS[reason]) {
    case 'Shipping Delay':
      return 1 + 0.2 * holiday
    case 'Order Tracking':
      return 1 + 0.1 * holiday
    case 'Gift & Personalization':
      return 1 + 0.35 * holiday
    case 'Repairs':
      return 1 + 0.015 * Math.max(0, mi - 12) + (latest ? 0.1 : 0)
    case 'Returns':
      return 1 - 0.01 * Math.max(0, mi - 12) - (latest ? 0.05 : 0)
    default:
      return 1
  }
}

function generateFacts(): ExecFacts {
  const rand = mulberry32(77)
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())
  const bernoulli = (n: number, p: number) => {
    let hits = 0
    for (let i = 0; i < n; i++) if (rand() < p) hits++
    return hits
  }

  const capacity = DAYS * VENDOR_SHARE.length * CHANNEL_WEIGHT.length * DIVISION_WEIGHT.length * CONTACT_REASONS.length
  const day = new Int16Array(capacity)
  const vendor = new Uint8Array(capacity)
  const channel = new Uint8Array(capacity)
  const division = new Uint8Array(capacity)
  const reason = new Uint8Array(capacity)
  const values = new Int32Array(capacity * MEASURES.length)

  const divisionTotal = DIVISION_WEIGHT.reduce((a, b) => a + b, 0)
  const channelTotal = CHANNEL_WEIGHT.reduce((a, b) => a + b, 0)
  let row = 0

  for (let d = 0; d < DAYS; d++) {
    const date = addDays(DATA_START, d)
    const month = Number(date.slice(5, 7)) - 1
    const mi = (Number(date.slice(0, 4)) - 2024) * 12 + month - 11
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
    const weekend = weekday === 0 || weekday === 6

    const spike = rand() < 0.025 ? 1.18 + rand() * 0.12 : 1
    const dayFactor = MONTH_VOLUME[month] * (1 + gauss() * 0.04) * spike * (weekend ? 0.55 : 1)
    const avgGrowth = DIVISION_WEIGHT.reduce((sum, w, i) => sum + w * (1 + DIVISION_GROWTH[i]) ** mi, 0) / divisionTotal
    const staffing = (weekend ? 0.62 : 1.02) + 0.007 * mi
    const load = (dayFactor * avgGrowth) / staffing
    const pressure = Math.max(0, load - 1)

    for (let v = 0; v < VENDOR_SHARE.length; v++) {
      for (let c = 0; c < CHANNEL_WEIGHT.length; c++) {
        for (let dv = 0; dv < DIVISION_WEIGHT.length; dv++) {
          const reasonTotal = REASON_WEIGHT[dv].reduce((a, b) => a + b, 0)
          for (let r = 0; r < CONTACT_REASONS.length; r++) {
            const expected =
              3600 *
              dayFactor *
              VENDOR_SHARE[v] *
              ((CHANNEL_WEIGHT[c] * DIVISION_CHANNEL_SKEW[dv][c]) / channelTotal) *
              ((DIVISION_WEIGHT[dv] * (1 + DIVISION_GROWTH[dv]) ** mi) / divisionTotal) *
              ((REASON_WEIGHT[dv][r] * reasonFactor(r, mi, month)) / reasonTotal)
            const offered = Math.round(expected * (0.88 + rand() * 0.24))
            if (offered === 0) continue

            const handleRate = clamp(0.975 - pressure * 0.5 - (v === 1 ? 0.012 : 0) + (c === 1 ? 0.01 : 0) + gauss() * 0.005, 0.7, 0.995)
            const handled = Math.round(offered * handleRate)
            const within = clamp(0.82 - pressure * 0.8 + 0.0015 * mi + CHANNEL_WITHIN_SL[c] + (v === 0 ? 0.01 : -0.01) + gauss() * 0.01, 0.4, 0.99)
            const slMet = Math.round(handled * within)

            const aht = CHANNEL_AHT[c] * REASON_AHT_FACTOR[r] * (1 + pressure * 0.08 - 0.0015 * mi) * (1 + gauss() * 0.02)
            const acw = CHANNEL_ACW[c] * (1 - 0.001 * mi) * (1 + gauss() * 0.03)

            const npsResp = Math.round(handled * 0.07 * (0.8 + rand() * 0.4))
            const promoterP =             clamp(0.69 + 0.004 * mi + REASON_PROMOTER_SHIFT[r] + DIVISION_PROMOTER_SHIFT[dv] + (v === 0 ? 0.01 : -0.01) - pressure * 0.05, 0.2, 0.95)
                        const detractorP = clamp(0.11 - 0.0008 * mi - REASON_PROMOTER_SHIFT[r] * 0.5 + pressure * 0.05, 0.01, 0.5)
            const promoters = bernoulli(npsResp, promoterP)
            const detractors = bernoulli(npsResp - promoters, detractorP / (1 - promoterP))

            const osatResp = Math.round(handled * 0.05 * (0.8 + rand() * 0.4))
            const osatMean = clamp(9.1 + 0.004 * mi + REASON_PROMOTER_SHIFT[r] * 1.5 + DIVISION_PROMOTER_SHIFT[dv] - pressure * 0.4 + gauss() * 0.1, 6, 10)

            const evalsExpected = handled * 0.02
            const qaEvals = Math.floor(evalsExpected) + (rand() < evalsExpected % 1 ? 1 : 0)
            const passP = clamp(0.885 + 0.0015 * mi + DIVISION_PROMOTER_SHIFT[dv] * 0.3 - pressure * 0.03, 0.5, 0.99)

            const base = row * MEASURES.length
            day[row] = d
            vendor[row] = v
            channel[row] = c
            division[row] = dv
            reason[row] = r
            values[base] = offered
            values[base + 1] = handled
            values[base + 2] = slMet
            values[base + 3] = Math.round(handled * aht)
            values[base + 4] = Math.round(handled * acw)
            values[base + 5] = npsResp
            values[base + 6] = promoters
            values[base + 7] = detractors
            values[base + 8] = osatResp
            values[base + 9] = Math.round(osatResp * osatMean * 10)
            values[base + 10] = qaEvals
            values[base + 11] = bernoulli(qaEvals, passP)
            values[base + 12] = bernoulli(qaEvals, clamp(0.04 - 0.0004 * mi + pressure * 0.02, 0.005, 0.2))
            // Derived from the pass and critical draws above (no extra random draws), so earlier mock values stay unchanged.
            values[base + 13] = Math.round(qaEvals * (60 + 25 * passP) + values[base + 11] * 3 - values[base + 12] * 20)
            row++
          }
        }
      }
    }
  }

  return {
    count: row,
    day: day.subarray(0, row),
    vendor: vendor.subarray(0, row),
    channel: channel.subarray(0, row),
    division: division.subarray(0, row),
    reason: reason.subarray(0, row),
    values: values.subarray(0, row * MEASURES.length),
  }
}

let cache: ExecFacts | null = null
export const getExecFacts = () => (cache ??= generateFacts())

export const execFilterOptions = {
  teams: CASE_TEAMS as readonly string[],
  channels: EXEC_CHANNELS as readonly string[],
  divisions: DIVISIONS as readonly string[],
  reasons: CONTACT_REASONS as readonly string[],
}

export const defaultExecFilters: ExecFilters = {
  teams: [...execFilterOptions.teams],
  dates: datesInYear('2026'),
  channels: [...execFilterOptions.channels],
  divisions: [...execFilterOptions.divisions],
  reasons: [...execFilterOptions.reasons],
}
