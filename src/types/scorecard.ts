import type { Channel } from '../data/constants'
import type { DatasetMeta } from './dashboard'

export interface ScorecardFilters {
  advisor: string
  week: string
  channels: string[]
}

// One advisor, channel, and contact reason for a week (Monday start).
export interface WeeklyRow {
  week: string
  advisor: string
  channel: Channel
  reason: string
  contacts: number
  fcr: number
  transfers: number
  escalations: number
  talkSec: number
  holdSec: number
  acwSec: number
  voiceHours: number
  npsResponses: number
  promoters: number
  detractors: number
  osatResponses: number
  osatSatisfied: number
  attributes: number[]
  qaEvals: number
  qaScoreSum: number
  qaExceeds: number
  qaCategorySum: number[]
}

export interface StaffRow {
  week: string
  advisor: string
  loggedHours: number
  availableHours: number
}

export interface ScorecardMetrics {
  nps: number | null
  npsResponses: number
  promoters: number
  osat: number | null
  osatResponses: number
  qa: number | null
  qaEvals: number
  qaExceeds: number
  attributes: (number | null)[]
  categories: (number | null)[]
  contacts: Record<Channel, number>
  totalContacts: number
  callsPerHour: number | null
  ahtSec: number | null
  talkSec: number | null
  holdSec: number | null
  acwSec: number | null
  availability: number | null
  fcr: number | null
  transfers: number | null
  escalation: number | null
}

export interface ScorecardTrendPoint {
  label: string
  nps: number | null
  osat: number | null
  qa: number | null
  teamNps: number | null
  teamOsat: number | null
  teamQa: number | null
}

export interface ScorecardData {
  advisor: string
  team: string
  weekLabel: string
  weekNumber: number
  priorWeekLabel: string | null
  current: ScorecardMetrics
  prior: ScorecardMetrics | null
  teamMetrics: ScorecardMetrics
  trend: ScorecardTrendPoint[]
  meta: DatasetMeta
}
