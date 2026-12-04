interface SparklineProps {
  values: readonly (number | null)[]
  color?: string
}

const WIDTH = 120
const HEIGHT = 24

// Decorative trend line stretched to the height its parent gives it; the KPI value and variance carry the meaning,
// so it is hidden from assistive tech. The end dot is a zero-length round-capped line so stretching does not distort it.
export function Sparkline({ values, color = '#0F1934' }: SparklineProps) {
  const points = values.flatMap((value, index) => (value === null ? [] : [{ index, value }]))
  if (points.length < 2) return null
  const min = Math.min(...points.map((p) => p.value))
  const max = Math.max(...points.map((p) => p.value))
  const span = max - min || 1
  const x = (index: number) => (index / (values.length - 1)) * (WIDTH - 4) + 2
  const y = (value: number) => HEIGHT - 3 - ((value - min) / span) * (HEIGHT - 6)
  const last = points[points.length - 1]

  return (
    <svg className="sparkline" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <polyline points={points.map((p) => `${x(p.index)},${y(p.value)}`).join(' ')} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <line x1={x(last.index)} y1={y(last.value)} x2={x(last.index)} y2={y(last.value)} stroke={color} strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
