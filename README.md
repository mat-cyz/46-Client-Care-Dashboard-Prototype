# Chanel Client Care Quality Assessment Dashboard

Executive-facing React and TypeScript prototype for prior-day Client Care operations. It covers data from December 2024 through December 3, 2026 (the last refresh is December 4, 2026; data is through the prior day) with November 2026 as the default filter on the Quality Assessment, Case Management, and Advisor Scorecard pages. Monthly trend charts stop at the last complete month (November 2026) so the partial December does not read as a drop. All values are aggregated mock data for demonstration only. Structure and navigation patterns follow the Lucas Museum dashboard prototype.

## Run locally

```
npm install
npm run dev
```

Use `npm run build` for a production build.

## Prototype structure

- `src/data/constants.ts` holds picklist values, rating weights, the QA target (80), and chart colors from the Colorblind Safe brand palette.
- `src/data/mockData.ts` generates deterministic Salesforce-style Quality Assessment records (seeded, covering Dec 2024 - Dec 3, 2026 with the same 18 advisors throughout).
- `src/types/dashboard.ts` defines the record, filter, and dashboard data contracts.
- `src/services/dashboardService.ts` provides the `DashboardDataAdapter` boundary. `MockDashboardAdapter` can be replaced by an FDP gold-layer API or Power BI semantic-model adapter without changing the UI.
- `src/components` contains the sidebar, filter bar, KPI cards, charts, and tables.
- `src/pages/QualityAssessmentPage.tsx` composes the KPI, trend, distribution, team ranking, channel, and advisor sections plus the refresh footer.
- `src/pages/ExecutivePage.tsx` is the Executive Overview page (hash route `#executive-overview`, the default landing page). Flow: KPI snapshot (offered, handled, handle rate, service level vs the 80% target with green/yellow/red status, AHT, ACW, NPS, OSAT, each with prior-period variance and a sparkline), an Executive Readout narrative, then Volume (offered vs handled with a shaded gap, Week/Month, plus handle rate trend), Business Mix and Contact Drivers (volume by division with a Current Period / Trend Over Time toggle, top 10 contact reasons, and reason movers), Operational Efficiency and Quality & Service Health (one trend panel with a Service Level / Handle Time / NPS / OSAT / Quality Assessment toggle, beside the Client Experience Movement table of NPS, OSAT, Average QA Score, and Overall Exceeds Expectations Rate). Filters sit in the same top, centered filter bar as the other pages: team (Camelia, T-Tec, same options as Case Management), a Date Range hierarchy slicer (Year > Month > Date with tri-state checkboxes, expandable levels, and multi-select across years, months, and days), channel, division, and a searchable contact reason. It is backed by `src/data/executiveData.ts` (seeded day x vendor x channel x division x reason facts), `src/services/executiveService.ts` (aggregation, previous-period logic, rule-based readout), and `src/types/executive.ts`.
- `src/pages/CaseManagementPage.tsx` is the Case Management page (hash route `#case-management`): five KPIs, case volume by reason, a Week/Month resolution trend, an operational risk bubble matrix, open workload by team or boutique, and case aging. It is backed by `src/data/caseData.ts` (mock Salesforce Case records), `src/services/caseService.ts`, and `src/types/cases.ts`.
- `src/pages/AdvisorScorecardPage.tsx` is the Advisor Scorecard page (hash route `#advisor-scorecard`): weekly NPS, OSAT, and QA KPIs against targets (70, 85, 80) and the Camelia team score, voice of the client, a 6-week trend, NPS and quality insights, plus Activity, Efficiency, and Work Context sections that compare to the prior week. Filters: advisor, week (defaults to the last completed Mon-Sun week), and channel. It is backed by `src/data/scorecardData.ts` (mock weekly data), `src/services/scorecardService.ts`, and `src/types/scorecard.ts`.
- `src/views` hold each page's filters and data loading; `src/App.tsx` switches pages from the URL hash and the sidebar.
- `src/pages/GlossaryPage.tsx` is the Glossary page (hash route `#glossary`): searchable KPI definitions (filterable by page, with source), data sources, refresh rules, and targets and thresholds. Its content comes from `src/data/glossaryData.ts`, which also supplies the page footer DEFINITIONS popovers so the wording stays in one place.

## Behavior notes

- Filters: year, month, team, channel, status, and advisor, all based on the assessment Created Date.
- The trend line follows the Year filter and ignores the Month filter, so each selected year shows its months with data (for example, 2026 shows Jan-Nov); selected months are highlighted. With several years selected, each month combines them.
- QA score ranges 0-135: each of the four Client Experience dimensions is worth up to 33.75 points (Exceeds Expectations scores above the 25-point base). In the CX score averages, Exceeds Expectations is weighted 120 and the other ratings 100, 80, 60, and 0, so an average can exceed 100%.
- Overall QA pass is "Yes" when the QA score is at least 80 and Resolution is not rated "0% - Opportunity to Improve".
- Executive Overview defaults to the whole of 2026 (every month and date ticked; dates are listed as M/D/YYYY), unlike the other pages, which default to November 2026. It compares the selection with the previous period. Whole months compare with the same number of months immediately before them (one month compares to the month before), and a month still in progress compares with the same number of days at the start of the earlier month; any other selection of days compares with the same span of days immediately before its first day. It shows N/A when that falls before December 2024. The trends ignore the Date Range filter and end at the last complete month or week of the selection (26 complete Mon-Sun weeks or 12 months). Service Level is green at or above 80%, yellow within 3 points below, and red otherwise. Exceeds Expectations % follows the Overall EE Rate definition (Overall QA is "Yes"). Its mock values are generated separately from the Quality Assessment page, so the two will not reconcile.
- Product Reviews is marked Planned for Phase 2: non-interactive, greyed out, and focusable with release guidance on hover or focus (Escape dismisses it).
- Layout is capped at a 1920px wide by 900px tall canvas. From 1760px wide the KPI cards sit in one row and the advisor table sits beside the charts without scrolling; narrower windows stack the sections and the page scrolls vertically. The Chanel logo is a text wordmark placeholder; replace it with the approved brand asset. ABChanel Corpo falls back to Helvetica when the font is not installed.

## Refresh cycle

The intended production cadence is a scheduled overnight load into curated gold-layer tables in Federated Data Platform (FDP). Source ingestion and reconciliation should complete before 5:00 AM Eastern; the dashboard then publishes the most recently completed business day. Sources: Salesforce, Genesys, Medallia, Emplifi, PFS Web Sales, Product data.
