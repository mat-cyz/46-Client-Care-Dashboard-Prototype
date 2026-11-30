import { CartesianGrid, LabelList, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import type { ScorecardTrendPoint } from '../types/scorecard'
import { Plot } from './Charts'

const NAVY = '#0F1934'
const CORAL = '#FD625E'
const GREY = '#7F898A'
const GRID = '#E3E3E3'
const TICK = { fontSize: 12, fill: '#475052' }
const TOOLTIP_STYLE = { border: `1px solid ${GRID}`, borderRadius: 0, fontSize: 12, color: '#070F25' }

interface TrendChartProps {
  points: ScorecardTrendPoint[]
  metric: 'nps' | 'osat' | 'qa'
  name: string
  target: number
  format: (value: number) => string
  height: number
}

const KEYS = {
  nps: { own: 'nps', team: 'teamNps' },
  osat: { own: 'osat', team: 'teamOsat' },
  qa: { own: 'qa', team: 'teamQa' },
} as const

export function ScorecardTrendChart({ points, metric, name, target, format, height }: TrendChartProps) {
  const keys = KEYS[metric]
  const ceiling = metric === 'osat' ? 100 : Infinity
  const data = points.map((p) => ({ label: p.label, own: p[keys.own], team: p[keys.team], target }))
  const tooltipFormat = (value: unknown) => (typeof value === 'number' ? format(value) : 'N/A')

  return (
    <div className="chart" role="img" aria-label={`Line chart of weekly ${name} for the advisor and team with the target of ${format(target)}`}>
      <Plot height={height}>
        <LineChart data={data} margin={{ top: 18, right: 36, bottom: 0, left: -8 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: GRID }} padding={{ left: 16, right: 16 }} />
          <YAxis allowDecimals={false} domain={[(min: number) => Math.floor(min - 4), (max: number) => Math.min(ceiling, Math.ceil(max + 4))]} tick={TICK} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => format(v)} />
          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, series) => [tooltipFormat(value), String(series)]} />
          <Legend verticalAlign="top" align="right" height={20} iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
          <Line name={name} type="linear" dataKey="own" stroke={NAVY} strokeWidth={2} dot={{ r: 4 }} connectNulls isAnimationActive={false}>
            <LabelList dataKey="own" position="top" offset={8} fontSize={11} fill={NAVY} formatter={(value: unknown) => (typeof value === 'number' ? format(value) : '')} />
          </Line>
          <Line name="Team" type="linear" dataKey="team" stroke={GREY} strokeWidth={1.5} dot={{ r: 2 }} connectNulls isAnimationActive={false} />
          <Line name="Target" type="linear" dataKey="target" stroke={CORAL} strokeWidth={1.5} strokeDasharray="6 3" dot={false} isAnimationActive={false} />
        </LineChart>
      </Plot>
    </div>
  )
}
