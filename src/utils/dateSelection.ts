import { MONTHS } from '../data/constants'
import { DATA_END, DATA_START, addDays, daysBetween } from '../data/mockData'

export interface DateNode {
  key: string
  label: string
  // Full text for assistive tech, for example "Nov 2026" or "Nov 5, 2026".
  fullLabel: string
  // Every ISO date under this node (the date itself for a day).
  dates: string[]
  children: DateNode[]
}

let treeCache: DateNode[] | null = null

// Year -> Month -> Date hierarchy covering all days of data.
export function buildDateTree(): DateNode[] {
  if (treeCache) return treeCache
  const years: DateNode[] = []
  const days = daysBetween(DATA_START, DATA_END) + 1
  for (let d = 0; d < days; d++) {
    const date = addDays(DATA_START, d)
    const year = date.slice(0, 4)
    const monthIndex = Number(date.slice(5, 7)) - 1
    let yearNode = years[years.length - 1]
    if (!yearNode || yearNode.key !== year) {
      yearNode = { key: year, label: year, fullLabel: year, dates: [], children: [] }
      years.push(yearNode)
    }
    const monthKey = date.slice(0, 7)
    let monthNode = yearNode.children[yearNode.children.length - 1]
    if (!monthNode || monthNode.key !== monthKey) {
      monthNode = { key: monthKey, label: MONTHS[monthIndex], fullLabel: `${MONTHS[monthIndex]} ${year}`, dates: [], children: [] }
      yearNode.children.push(monthNode)
    }
    const dayNumber = Number(date.slice(8, 10))
    monthNode.children.push({ key: date, label: `${monthIndex + 1}/${dayNumber}/${year}`, fullLabel: `${MONTHS[monthIndex]} ${dayNumber}, ${year}`, dates: [date], children: [] })
    monthNode.dates.push(date)
    yearNode.dates.push(date)
  }
  treeCache = years
  return years
}

export const datesInYear = (year: string) => buildDateTree().find((y) => y.key === year)?.dates ?? []

export const allDates = () => buildDateTree().flatMap((year) => year.dates)

const shortDate = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}, ${date.slice(0, 4)}`

// Joins consecutive labels as "first - last"; otherwise lists them when there are few.
function joinRange(labels: string[], contiguous: boolean, noun: string) {
  if (labels.length === 1) return labels[0]
  if (contiguous) return `${labels[0]} - ${labels[labels.length - 1]}`
  return labels.length <= 3 ? labels.join(', ') : `${labels.length} ${noun}`
}

// Human-readable summary of a date selection, preferring whole years, then whole months, then days.
export function describeSelection(dates: readonly string[]): string {
  const sorted = [...new Set(dates)].sort()
  if (!sorted.length) return 'No period selected'
  const selected = new Set(sorted)
  const tree = buildDateTree()
  const isFull = (node: DateNode) => node.dates.every((d) => selected.has(d))

  const fullYears = tree.filter(isFull)
  if (fullYears.reduce((sum, y) => sum + y.dates.length, 0) === sorted.length) {
    const indexes = fullYears.map((y) => tree.indexOf(y))
    return joinRange(fullYears.map((y) => y.label), indexes.every((i, n) => n === 0 || i === indexes[n - 1] + 1), 'years')
  }

  const months = tree.flatMap((y) => y.children)
  const fullMonths = months.filter(isFull)
  if (fullMonths.reduce((sum, m) => sum + m.dates.length, 0) === sorted.length) {
    const indexes = fullMonths.map((m) => months.indexOf(m))
    return joinRange(fullMonths.map((m) => m.fullLabel), indexes.every((i, n) => n === 0 || i === indexes[n - 1] + 1), 'months')
  }

  if (sorted.length === 1) return shortDate(sorted[0])
  const contiguous = daysBetween(sorted[0], sorted[sorted.length - 1]) === sorted.length - 1
  return contiguous ? `${shortDate(sorted[0])} - ${shortDate(sorted[sorted.length - 1])}` : `${sorted.length} days selected`
}
