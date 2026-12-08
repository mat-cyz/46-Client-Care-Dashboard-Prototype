import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { DIVISIONS, DIVISION_COLORS, SERVICE_LEVEL_TARGET } from '../data/executiveData'
import type { Division } from '../data/executiveData'
import type { DivisionRow, DivisionTrendPoint, ExecTrendPoint, ReasonRow } from '../types/executive'
import { fmtDuration, fmtInt, fmtPct } from '../utils/format'
import { Plot } from './Charts'

const INK = '#070F25'
const NAVY = '#0F1934'
const CORAL = '#FD625E'
const TEAL = '#168980'
const PURPLE = '#B887AD'
const GRID = '#E3E3E3'
const TICK = { fontSize: 12, fill: '#475052' }
const TOOLTIP_STYLE = { border: `1px solid ${GRID}`, borderRadius: 0, fontSize: 12, color: INK }
const MARGIN = { top: 6, right: 8, bottom: 0, left: -6 }
// Shared by the metric trends in the Operational Efficiency and Quality & Service Health section.
const OPS_PLOT_HEIGHT = 260
const TIME_AXIS = { interval: 'preserveStartEnd' as const, minTickGap: 12, tick: { ...TICK, fontSize: 11 }, tickLine: false, axisLine: { stroke: GRID } }

const asNumber = (value: unknown) => (typeof value === 'number' ? value : Number(value))
const thousands = (value: number) => (value >= 1000 ? `${Math.round(value / 1000)}k` : String(value))
const padded = (amount: number): [(min: number) => number, (max: number) => number] => [(min) => Math.floor(min - amount), (max) => Math.ceil(max + amount)]
const signedPct = (value: number | null) => (value === null ? 'n/a' : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`)

function SingleLineTick({ x, y, payload }: { x?: number | string; y?: number | string; payload?: { value: string } }) {
  return (
    <text x={Number(x) - 4} y={y} dy="0.32em" textAnchor="end" fontSize={11} fill={INK}>{payload?.value}</text>
  )
}

interface PointTooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: ExecTrendPoint }>
}

function VolumeTooltip({ active, payload }: PointTooltipProps) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div className="risk-tooltip">
      <strong>{point.label}</strong>
      <span>Offered {fmtInt(point.offered)}{point.offeredChange !== null && ` (${signedPct(point.offeredChange)} vs previous)`}</span>
      <span>Handled {fmtInt(point.handled)}</span>
      <span>Gap {fmtInt(point.unhandled)} contacts ({fmtPct(point.gapPct)} of offered)</span>
    </div>
  )
}

export function VolumeTrendChart({ points }: { points: ExecTrendPoint[] }) {
  const values = points.flatMap((p) => [p.offered, p.handled])
  const low = Math.floor((Math.min(...values) * 0.85) / 1000) * 1000
  return (
    <div className="chart" role="img" aria-label="Line chart of contacts offered and contacts handled, with the gap between them shaded">
      <Plot height={250}>
        <ComposedChart data={points} margin={MARGIN}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...TIME_AXIS} />
          <YAxis domain={[low, (max: number) => Math.ceil((max * 1.05) / 1000) * 1000]} tickFormatter={thousands} tick={TICK} tickLine={false} axisLine={false} width={44} allowDataOverflow />
          <Tooltip content={<VolumeTooltip />} />
          <Legend verticalAlign="bottom" iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
          <Area dataKey="handled" stackId="gap" stroke="none" fill="none" legendType="none" isAnimationActive={false} activeDot={false} />
          <Area dataKey="unhandled" name="Gap (offered not handled)" stackId="gap" stroke="none" fill={CORAL} fillOpacity={0.3} isAnimationActive={false} activeDot={false} />
          <Line name="Offered" type="monotone" dataKey="offered" stroke={NAVY} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
          <Line name="Handled" type="monotone" dataKey="handled" stroke={TEAL} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
        </ComposedChart>
      </Plot>
    </div>
  )
}

export function HandleRateChart({ points }: { points: ExecTrendPoint[] }) {
  return (
    <div className="chart" role="img" aria-label="Line chart of handle rate, handled divided by offered">
      <Plot height={250}>
        <LineChart data={points} margin={MARGIN}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...TIME_AXIS} />
          <YAxis domain={padded(1)} tickFormatter={(v: number) => `${v}%`} tick={TICK} tickLine={false} axisLine={false} width={44} />
          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [fmtPct(asNumber(value)), 'Handle rate']} />
          <Line name="Handle rate" type="monotone" dataKey="handleRate" stroke={TEAL} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
        </LineChart>
      </Plot>
    </div>
  )
}

interface DivisionTooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: DivisionRow }>
}

function DivisionTooltip({ active, payload }: DivisionTooltipProps) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <div className="risk-tooltip">
      <strong>{row.division}</strong>
      <span>{fmtInt(row.offered)} contacts ({fmtPct(row.share)} of total)</span>
      <span>Handle rate {fmtPct(row.handleRate)}</span>
      <span>Volume vs prior {signedPct(row.change)}</span>
    </div>
  )
}

// Slice labels sit mid-ring; dark slices get white text.
const DARK_SLICES: readonly string[] = [DIVISION_COLORS.Fashion]

interface DonutLabelProps {
  cx?: number
  cy?: number
  midAngle?: number
  innerRadius?: number
  outerRadius?: number
  division?: Division
  share?: number
  offered?: number
}

function DonutLabel({ cx = 0, cy = 0, midAngle = 0, innerRadius = 0, outerRadius = 0, division, share = 0, offered = 0 }: DonutLabelProps) {
  const radius = (innerRadius + outerRadius) / 2
  const angle = (-midAngle * Math.PI) / 180
  const x = cx + radius * Math.cos(angle)
  const y = cy + radius * Math.sin(angle)
  const fill = division && DARK_SLICES.includes(DIVISION_COLORS[division]) ? '#FFFFFF' : INK
  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={fill}>
      <tspan x={x} dy="-0.6em" fontSize={12} fontWeight={600}>{fmtPct(share)}</tspan>
      <tspan x={x} dy="1.3em" fontSize={11}>{fmtInt(offered)}</tspan>
    </text>
  )
}

// Donut with the total in the middle, each slice labelled with its percent share and volume, and a name-only legend.
export function DivisionDonutChart({ rows }: { rows: DivisionRow[] }) {
  const total = rows.reduce((sum, row) => sum + row.offered, 0)
  return (
    <div className="chart donut" role="img" aria-label="Donut chart of contact volume and percent contribution by division">
      <div className="donut-plot">
        <Plot height={220}>
          <PieChart>
            <Tooltip content={<DivisionTooltip />} />
            <Pie data={rows} dataKey="offered" nameKey="division" innerRadius="46%" outerRadius="94%" paddingAngle={2} stroke="#FFFFFF" label={<DonutLabel />} labelLine={false} isAnimationActive={false}>
              {rows.map((row) => <Cell key={row.division} fill={DIVISION_COLORS[row.division]} />)}
            </Pie>
          </PieChart>
        </Plot>
        <div className="donut-center">
          <b>{fmtInt(total)}</b>
          <small>contacts</small>
        </div>
      </div>
      <ul className="donut-legend">
        {rows.map((row) => (
          <li key={row.division}>
            <i style={{ background: DIVISION_COLORS[row.division] }} />
            <span>{row.division}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface DivisionTrendTooltipProps {
  active?: boolean
  label?: string | number
  payload?: ReadonlyArray<{ name?: string | number; value?: unknown; color?: string }>
}

function DivisionTrendTooltip({ active, label, payload }: DivisionTrendTooltipProps) {
  if (!active || !payload?.length) return null
  const total = payload.reduce((sum, entry) => sum + asNumber(entry.value), 0)
  return (
    <div className="risk-tooltip">
      <strong>{label}</strong>
      {[...payload].reverse().map((entry) => (
        <span key={String(entry.name)} style={{ color: entry.color }}>
          {entry.name}: {fmtInt(asNumber(entry.value))} ({fmtPct(total ? (asNumber(entry.value) / total) * 100 : 0)} of total)
        </span>
      ))}
      <span>Total: {fmtInt(total)}</span>
    </div>
  )
}

export function DivisionTrendChart({ points }: { points: DivisionTrendPoint[] }) {
  const data = points.map((p) => ({ label: p.label, ...p.values }))
  return (
    <div className="chart" role="img" aria-label="Stacked column chart of contact volume by division over time">
      <Plot height={220}>
        <BarChart data={data} margin={MARGIN} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...TIME_AXIS} />
          <YAxis tickFormatter={thousands} tick={TICK} tickLine={false} axisLine={false} width={44} />
          <Tooltip content={<DivisionTrendTooltip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
          <Legend verticalAlign="bottom" iconType="square" wrapperStyle={{ fontSize: 11 }} />
          {DIVISIONS.map((division) => (
            <Bar key={division} dataKey={division} stackId="division" fill={DIVISION_COLORS[division]} isAnimationActive={false} />
          ))}
        </BarChart>
      </Plot>
    </div>
  )
}

export function ContactReasonChart({ rows }: { rows: ReasonRow[] }) {
  const data = rows.map((row) => ({ ...row, label: `${fmtInt(row.offered)} · ${fmtPct(row.share)}` }))
  return (
    <div className="chart" role="img" aria-label="Horizontal bar chart of the top 10 contact reasons by volume and percent share">
      <Plot height={300}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 116, bottom: 0, left: 0 }} barCategoryGap={3}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" tickFormatter={thousands} tick={TICK} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis type="category" dataKey="reason" width={150} tick={SingleLineTick} tickLine={false} axisLine={false} interval={0} />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(0,0,0,0.04)' }} formatter={(value, _name, item) => [`${fmtInt(asNumber(value))} (${fmtPct((item.payload as ReasonRow).share)} of contacts)`, 'Contacts']} />
          <Bar dataKey="offered" fill={NAVY} isAnimationActive={false}>
            <LabelList dataKey="label" position="right" fontSize={11} fill={INK} />
          </Bar>
        </BarChart>
      </Plot>
    </div>
  )
}

// Diverging bars as plain markup so the arrow, direction word, and size stay readable to assistive tech.
export function ReasonMovers({ rows, priorLabel }: { rows: ReasonRow[]; priorLabel: string }) {
  if (!rows.length) return <p className="chart-note">No prior period is available to compare against.</p>
  const max = Math.max(...rows.map((r) => Math.abs(r.change ?? 0)), 1)
  return (
    <>
      <ul className="movers" aria-label={`Change in contact volume by reason versus the ${priorLabel.toLowerCase()}`}>
        {rows.map((row) => {
          const change = row.change ?? 0
          const up = change >= 0
          return (
            <li key={row.reason} className="mover-row">
              <span className="mover-name">{row.reason}</span>
              <span className="mover-track" aria-hidden="true">
                <i className={up ? 'up' : 'down'} style={{ width: `${(Math.abs(change) / max) * 50}%` }} />
              </span>
              <b className={`mover-value ${up ? 'up' : 'down'}`}>
                <span aria-hidden="true">{up ? '▲' : '▼'}</span>
                <span className="sr-only">{up ? 'Up' : 'Down'} </span>
                {Math.abs(change).toFixed(0)}%
              </b>
            </li>
          )
        })}
      </ul>
      <p className="chart-note">Change in contacts versus the {priorLabel.toLowerCase()}, for the top 10 reasons.</p>
    </>
  )
}

export function ServiceLevelChart({ points }: { points: ExecTrendPoint[] }) {
  return (
    <div className="chart" role="img" aria-label={`Line chart of service level by month against the ${SERVICE_LEVEL_TARGET}% target`}>
      <Plot height={OPS_PLOT_HEIGHT}>
        <LineChart data={points} margin={MARGIN}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...TIME_AXIS} />
          <YAxis domain={[(min: number) => Math.floor(Math.min(min, SERVICE_LEVEL_TARGET) - 3), (max: number) => Math.ceil(Math.max(max, SERVICE_LEVEL_TARGET) + 3)]} tickFormatter={(v: number) => `${v}%`} tick={TICK} tickLine={false} axisLine={false} width={44} />
          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [fmtPct(asNumber(value)), 'Service level']} />
          <ReferenceLine y={SERVICE_LEVEL_TARGET} stroke={CORAL} strokeDasharray="5 4" label={{ value: `Target ${SERVICE_LEVEL_TARGET}%`, position: 'insideTopRight', fontSize: 11, fill: '#9c2f2f' }} />
          <Line name="Service level" type="monotone" dataKey="serviceLevel" stroke={NAVY} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
        </LineChart>
      </Plot>
    </div>
  )
}

export function HandleTimeChart({ points }: { points: ExecTrendPoint[] }) {
  return (
    <div className="chart" role="img" aria-label="Dual-axis line chart of average handle time and after call work by month">
      <Plot height={OPS_PLOT_HEIGHT}>
        <LineChart data={points} margin={{ ...MARGIN, right: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...TIME_AXIS} />
          <YAxis yAxisId="aht" domain={padded(20)} tickFormatter={(v: number) => fmtDuration(v)} tick={TICK} tickLine={false} axisLine={false} width={52} />
          <YAxis yAxisId="acw" orientation="right" domain={padded(4)} tickFormatter={(v: number) => `${v}s`} tick={TICK} tickLine={false} axisLine={false} width={40} />
          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, name) => [name === 'AHT' ? fmtDuration(asNumber(value)) : `${Math.round(asNumber(value))} sec`, String(name)]} />
          <Legend verticalAlign="bottom" iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
          <Line yAxisId="aht" name="AHT" type="monotone" dataKey="aht" stroke={NAVY} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
          <Line yAxisId="acw" name="ACW" type="monotone" dataKey="acw" stroke={PURPLE} strokeWidth={2} strokeDasharray="6 3" dot={{ r: 3 }} isAnimationActive={false} />
        </LineChart>
      </Plot>
    </div>
  )
}

export function ScoreTrendChart({ points, metric }: { points: ExecTrendPoint[]; metric: 'nps' | 'osat' }) {
  const isNps = metric === 'nps'
  const name = isNps ? 'NPS' : 'OSAT'
  return (
    <div className="chart" role="img" aria-label={`Line chart of ${name} by month`}>
      <Plot height={OPS_PLOT_HEIGHT}>
        <LineChart data={points} margin={MARGIN}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...TIME_AXIS} />
          <YAxis domain={isNps ? padded(3) : [(min: number) => Math.floor(min * 10 - 1) / 10, (max: number) => Math.ceil(max * 10 + 1) / 10]} tickFormatter={(v: number) => (isNps ? String(v) : v.toFixed(1))} tick={TICK} tickLine={false} axisLine={false} width={40} />
          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [isNps ? asNumber(value).toFixed(0) : `${asNumber(value).toFixed(2)} / 10`, name]} />
          <Line name={name} type="monotone" dataKey={metric} stroke={isNps ? NAVY : TEAL} strokeWidth={2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
        </LineChart>
      </Plot>
    </div>
  )
}

export function QualityTrendChart({ points }: { points: ExecTrendPoint[] }) {
  return (
    <div className="chart" role="img" aria-label="Dual-axis line chart of Exceeds Expectations percent and Average QA Score by month">
          <Plot height={OPS_PLOT_HEIGHT}>
        <LineChart data={points} margin={{ ...MARGIN, right: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...TIME_AXIS} />
          <YAxis yAxisId="exceeds" domain={padded(2)} tickFormatter={(v: number) => `${v}%`} tick={TICK} tickLine={false} axisLine={false} width={44} />
          <YAxis yAxisId="qa" orientation="right" domain={padded(2)} tick={TICK} tickLine={false} axisLine={false} width={40} />
          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, name) => [name === 'Average QA Score' ? asNumber(value).toFixed(1) : fmtPct(asNumber(value)), String(name)]} />
          <Legend verticalAlign="bottom" iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
          <Line yAxisId="exceeds" name="Exceeds Expectations" type="monotone" dataKey="exceedsPct" stroke={TEAL} strokeWidth={2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
          <Line yAxisId="qa" name="Average QA Score" type="monotone" dataKey="avgQa" stroke={NAVY} strokeWidth={2} strokeDasharray="6 3" dot={{ r: 3 }} connectNulls isAnimationActive={false} />
        </LineChart>
      </Plot>
    </div>
  )
}
