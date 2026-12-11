import type { PageId } from '../types/navigation'
import { QA_MAX, QA_TARGET, RATINGS } from './constants'
import { SERVICE_LEVEL_TARGET } from './executiveData'
import { NPS_TARGET, OSAT_TARGET } from './scorecardData'

export type DefinitionList = readonly (readonly [string, string])[]

// Definitions are shared by the page footers and the Glossary page so the wording cannot drift.
export const QA_DEFINITIONS = [
  ['Average QA Score', `Mean QA score across evaluations, from 0 to ${QA_MAX}.`],
  ['QA Score Target', `Benchmark of ${QA_TARGET}.`],
  ['Variance to Target', 'Average QA Score minus the QA Score Target.'],
  ['Evaluation Volume', 'Count of QA assessments in the current selection.'],
  ['Overall Exceeds Expectations Rate (Overall EE Rate)', 'Share of evaluations where Overall QA is "Yes": QA score of at least 80 and Resolution not rated 0%.'],
  ['Client Experience scores', `Average rating weight for Resolution, Discovery, and Communication (${RATINGS.map((r) => r.pct).join(', ')}; Exceeds Expectations scores 120, so these reach 120%) and for Process & Procedure (no Exceeds option; maximum 100%).`],
] as const

export const EXEC_DEFINITIONS = [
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

export const CASE_DEFINITIONS = [
  ['Total Case Count', 'Cases created in the current selection.'],
  ['Open Technical Bugs', 'Open cases with the reason Disconnected / Dead Air or Incomplete Chat.'],
  ['Escalated Case Count', 'Cases that were escalated beyond the first-line team.'],
  ['Requires Follow-Up Case Count', 'Cases flagged as needing further follow-up.'],
  ['First Call Resolution', 'Share of cases resolved at first contact.'],
  ['Case duration', 'Days from creation to closure; for open cases, age as of the last data date.'],
  ['SPLY', 'Same period last year. Counts are compared in percent and rates in percentage points.'],
] as const

export const SCORECARD_DEFINITIONS = [
  ['NPS Score', `% of promoters (ratings 9-10) minus % of detractors (ratings 0-6) among valid survey responses. Target: ${NPS_TARGET}.`],
  ['OSAT Score', `Satisfaction score from 0 to 100: the share of valid survey responses that are satisfied. Target: ${OSAT_TARGET}.`],
  ['QA Score', `Average Quality Assessment score across completed evaluations, from 0 to ${QA_MAX}. Target: ${QA_TARGET}.`],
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

export const GLOSSARY_PAGES: readonly PageId[] = ['executive-overview', 'quality-assessment', 'case-management', 'advisor-scorecard']

export const PAGE_LABELS: Record<PageId, string> = {
  'executive-overview': 'Executive Overview',
  'quality-assessment': 'Quality Assessment',
  'case-management': 'Case Management',
  'advisor-scorecard': 'Advisor Scorecard',
  glossary: 'Glossary',
}

export interface GlossaryEntry {
  term: string
  definition: string
  page: PageId
  source: string
}

const CALCULATED = 'Calculated in dashboard'

function entries(page: PageId, list: DefinitionList, defaultSource: string, overrides: Record<string, string> = {}): GlossaryEntry[] {
  return list.map(([term, definition]) => ({ term, definition, page, source: overrides[term] ?? defaultSource }))
}

export const GLOSSARY_ENTRIES: readonly GlossaryEntry[] = [
  ...entries('executive-overview', EXEC_DEFINITIONS, 'Genesys', {
    NPS: 'Medallia',
    OSAT: 'Medallia',
    'Average QA Score': 'Salesforce',
    'Exceeds Expectations %': 'Salesforce',
    'Previous period': CALCULATED,
  }),
  ...entries('quality-assessment', QA_DEFINITIONS, 'Salesforce', { 'Variance to Target': CALCULATED }),
  ...entries('case-management', CASE_DEFINITIONS, 'Salesforce', { SPLY: CALCULATED }),
  ...entries('advisor-scorecard', SCORECARD_DEFINITIONS, 'Genesys', {
    'NPS Score': 'Medallia',
    'OSAT Score': 'Medallia',
    'QA Score': 'Salesforce',
    'QA Exceeds Expectations': 'Salesforce',
    'Team Score': CALCULATED,
    'FCR %': 'Genesys, Salesforce',
    'Transfers %': 'Genesys, Salesforce',
    'Escalation Rate %': 'Genesys, Salesforce',
    Comparison: CALCULATED,
  }),
]

export interface SourceRow {
  name: string
  provides: string
  usedOn: string
}

export const DATA_SOURCES: readonly SourceRow[] = [
  { name: 'Salesforce', provides: 'Quality Assessment records (scores, Client Experience ratings, Overall QA flag) and Case records (reason, status, escalation, follow-up, dates).', usedOn: 'Quality Assessment, Case Management, and the QA measures on Executive Overview and Advisor Scorecard' },
  { name: 'Genesys', provides: 'Contact volumes, service level, handle time, and advisor activity and availability.', usedOn: 'Executive Overview and Advisor Scorecard' },
  { name: 'Medallia', provides: 'Post-contact survey responses: NPS, OSAT, and verbatim comments.', usedOn: 'Executive Overview and Advisor Scorecard' },
  { name: 'Emplifi', provides: 'Social and messaging engagement and review data.', usedOn: 'Planned for Phase 2 pages; not used by the current pages' },
  { name: 'PFS Web Sales', provides: 'Web sales and conversion data.', usedOn: 'Planned for Phase 2 pages; not used by the current pages' },
  { name: 'Product data', provides: 'Product reference data for review and sales analysis.', usedOn: 'Planned for Phase 2 pages; not used by the current pages' },
]

export const REFRESH_RULES: readonly (readonly [string, string])[] = [
  ['Load cadence', 'A scheduled overnight load into curated gold-layer tables in the Federated Data Platform (FDP).'],
  ['Availability', 'Source ingestion and reconciliation complete before 5:00 AM Eastern.'],
  ['Data through', 'The dashboard publishes the most recently completed day, so data is through the prior day.'],
  ['Last refreshed', 'Every page footer shows when the latest load finished and the date the data runs through.'],
  ['Complete periods', 'Monthly trends stop at the last complete month, and weekly views use the last completed Monday to Sunday week, so a partial period never reads as a drop.'],
  ['Failed refresh', 'If a refresh fails, the page keeps the previous result and shows a Retry option.'],
  ['Mock data', 'This prototype uses seeded, aggregated mock data for demonstration only; figures are not production values.'],
]

export interface TargetRow {
  measure: string
  target: string
  rule: string
  page: PageId
}

export const TARGETS: readonly TargetRow[] = [
  { measure: 'Average QA Score', target: String(QA_TARGET), rule: `Scored from 0 to ${QA_MAX}. Variance to Target is the average minus ${QA_TARGET}.`, page: 'quality-assessment' },
  { measure: 'Service Level', target: `${SERVICE_LEVEL_TARGET}%`, rule: 'Green at or above target, yellow within 3 points below, red otherwise.', page: 'executive-overview' },
  { measure: 'NPS Score', target: String(NPS_TARGET), rule: 'Compared with the prior week and the Camelia team score.', page: 'advisor-scorecard' },
  { measure: 'OSAT Score', target: String(OSAT_TARGET), rule: 'Compared with the prior week and the Camelia team score.', page: 'advisor-scorecard' },
  { measure: 'QA Score', target: String(QA_TARGET), rule: 'Compared with the prior week and the Camelia team score.', page: 'advisor-scorecard' },
]
