import { CHANNELS, MONTHS, RATINGS } from './constants'
import type { Channel } from './constants'
import { CASE_TYPES } from './caseTypes'
import { DATA_START, addDays, datasetMeta, mulberry32, toRating } from './mockData'
import type { ScorecardFilters, StaffRow, WeeklyRow } from '../types/scorecard'

export const NPS_TARGET = 70
export const OSAT_TARGET = 85
export const TEAM_NAME = 'Camelia'
export const DEFAULT_ADVISOR = 'Elise Fontaine'
export const TREND_WEEKS = 6
export const NPS_ATTRIBUTES = ['Friendly', 'Helped in reasonable time', 'Knowledgeable', 'Willing to help', 'Communicated clearly'] as const

interface ScorecardAdvisor {
  name: string
  skill: number
  volume: number
}

const ADVISORS: ScorecardAdvisor[] = [
  { name: 'Elise Fontaine', skill: 0.3, volume: 1 },
  { name: 'Amelie Laurent', skill: 0.45, volume: 1.05 },
  { name: 'Camille Rousseau', skill: 0.2, volume: 0.95 },
  { name: 'Juliette Marchand', skill: -0.15, volume: 1.1 },
  { name: 'Sophie Bernard', skill: 0.05, volume: 0.9 },
  { name: 'Marcus Whitfield', skill: -0.4, volume: 1 },
  { name: 'Daniel Ortiz', skill: 0.1, volume: 1.05 },
  { name: 'Priya Nair', skill: 0.3, volume: 0.95 },
  { name: 'Hannah Brooks', skill: -0.25, volume: 1 },
  { name: 'Lucas Moreau', skill: 0, volume: 1.1 },
]

const CHANNEL_VOLUME: Record<Channel, number> = { Phone: 240, Chat: 160, Email: 120 }
const REASON_WEIGHT = [0.14, 0.12, 0.06, 0.13, 0.05, 0.09, 0.04, 0.04, 0.08, 0.08, 0.07, 0.1]
const REASON_HANDLE_FACTOR = [0.8, 1, 0.85, 0.9, 0.7, 1.35, 1.2, 0.7, 1.1, 1.25, 1, 0.95]
const ATTRIBUTE_BASE = [0.96, 0.88, 0.92, 0.95, 0.91]
const QA_BIAS = [0.1, -0.15, -0.25, 0.15]

const DAY_MS = 86_400_000
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function firstMonday(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
  return addDays(date, (8 - weekday) % 7)
}

// Weeks run Monday to Sunday and appear once the Sunday is within the loaded data.
function buildWeeks() {
  const weeks: string[] = []
  for (let monday = firstMonday(DATA_START); addDays(monday, 6) <= datasetMeta.dataThrough; monday = addDays(monday, 7)) weeks.push(monday)
  return weeks
}

export const WEEKS = buildWeeks()

export function isoWeek(date: string) {
  const day = new Date(`${date}T00:00:00Z`)
  const thursday = new Date(day.getTime() + (3 - ((day.getUTCDay() + 6) % 7)) * DAY_MS)
  const jan1 = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  return Math.floor((thursday.getTime() - jan1) / (7 * DAY_MS)) + 1
}

export function weekRangeLabel(monday: string) {
  const sunday = addDays(monday, 6)
  const month = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1]
  const day = (date: string) => Number(date.slice(8, 10))
  const year = sunday.slice(0, 4)
  if (monday.slice(0, 4) !== year) return `${month(monday)} ${day(monday)}, ${monday.slice(0, 4)}\u2013${month(sunday)} ${day(sunday)}, ${year}`
  if (monday.slice(5, 7) !== sunday.slice(5, 7)) return `${month(monday)} ${day(monday)}\u2013${month(sunday)} ${day(sunday)}, ${year}`
  return `${month(monday)} ${day(monday)}\u2013${day(sunday)}, ${year}`
}

const ratingPct = Object.fromEntries(RATINGS.map((r) => [r.key, r.pct])) as Record<string, number>
const ratingPoints = Object.fromEntries(RATINGS.map((r) => [r.key, r.points])) as Record<string, number>

function generate() {
  const rand = mulberry32(147)
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())
  const binom = (n: number, p: number) => {
    let hits = 0
    for (let i = 0; i < n; i++) if (rand() < p) hits++
    return hits
  }

  const rows: WeeklyRow[] = []
  const staff: StaffRow[] = []

  for (const week of WEEKS) {
    const seasonal = Number(week.slice(5, 7)) >= 11 ? 1.2 : 1
    for (const advisor of ADVISORS) {
      const level = advisor.skill + gauss() * 0.2
      const logged = 36 + gauss() * 2
      staff.push({ week, advisor: advisor.name, loggedHours: logged, availableHours: logged * clamp(0.2 + advisor.skill * 0.03 + gauss() * 0.03, 0.08, 0.4) })

      for (const channel of CHANNELS) {
        CASE_TYPES.forEach((reason, index) => {
          const phoneOnly = reason === 'Disconnected / Dead Air'
          const chatOnly = reason === 'Incomplete Chat'
          if ((phoneOnly && channel !== 'Phone') || (chatOnly && channel !== 'Chat')) return

          const lambda = advisor.volume * seasonal * CHANNEL_VOLUME[channel] * REASON_WEIGHT[index]
          const contacts = Math.max(0, Math.round(lambda + gauss() * Math.sqrt(lambda)))
          if (contacts === 0) return

          const promoterRate = clamp(0.62 + level * 0.1, 0.3, 0.9)
          const npsResponses = binom(contacts, 0.046)
          const promoters = binom(npsResponses, promoterRate)
          const detractors = binom(npsResponses - promoters, clamp(0.25 - level * 0.1, 0.05, 0.5))
          const osatResponses = binom(contacts, 0.048)

          const qaEvals = binom(contacts, 0.015)
          let qaScoreSum = 0
          let qaExceeds = 0
          const qaCategorySum = [0, 0, 0, 0]
          for (let i = 0; i < qaEvals; i++) {
            const shared = gauss() * 0.5
            let score = 0
            QA_BIAS.forEach((bias, dimension) => {
              let rating = toRating(level + bias + shared + gauss() * 0.85)
              // Process & Procedure has no Exceeds Expectations option.
              if (dimension === 2 && rating === 'exceeds') rating = 'meets'
              score += ratingPoints[rating]
              qaCategorySum[dimension] += ratingPct[rating]
            })
            qaScoreSum += score
            if (score > 100) qaExceeds++
          }

          const phone = channel === 'Phone'
          const handle = REASON_HANDLE_FACTOR[index]
          rows.push({
            week,
            advisor: advisor.name,
            channel,
            reason,
            contacts,
            fcr: binom(contacts, clamp(0.85 + level * 0.04, 0.5, 0.97)),
            transfers: binom(contacts, clamp(0.09 - level * 0.02, 0.01, 0.3)),
            escalations: binom(contacts, clamp(0.035 - level * 0.01, 0.005, 0.2)),
            talkSec: phone ? Math.round(contacts * Math.max(60, 270 * handle + gauss() * 15)) : 0,
            holdSec: phone ? Math.round(contacts * Math.max(5, 30 * handle - level * 5 + gauss() * 5)) : 0,
            acwSec: phone ? Math.round(contacts * Math.max(10, 60 * handle + gauss() * 5)) : 0,
            voiceHours: phone ? contacts / clamp(10 + level * 0.8 + gauss() * 0.5, 7, 13) : 0,
            npsResponses,
            promoters,
            detractors,
            osatResponses,
            osatSatisfied: binom(osatResponses, clamp(0.9 + level * 0.03, 0.5, 0.99)),
            attributes: ATTRIBUTE_BASE.map((base) => binom(npsResponses, clamp(base + level * 0.02, 0.5, 0.99))),
            qaEvals,
            qaScoreSum,
            qaExceeds,
            qaCategorySum,
          })
        })
      }
    }
  }
  return { rows, staff }
}

let cache: ReturnType<typeof generate> | undefined
export const getScorecardData = () => (cache ??= generate())

export const scorecardFilterOptions = {
  advisors: ADVISORS.map((a) => a.name).sort() as readonly string[],
  weeks: WEEKS.slice(-52).reverse(),
  channels: CHANNELS as readonly string[],
}

export const defaultScorecardFilters: ScorecardFilters = {
  advisor: DEFAULT_ADVISOR,
  week: WEEKS[WEEKS.length - 1],
  channels: [...CHANNELS],
}
