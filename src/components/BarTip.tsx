import { useId, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

interface BarTipProps {
  title: string
  lines: string[]
  align?: 'start' | 'end'
  className?: string
  style?: CSSProperties
  children: ReactNode
}

// Hover and keyboard-focus tooltip for chart bars; Escape dismisses it.
export function BarTip({ title, lines, align = 'start', className = '', style, children }: BarTipProps) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const tipId = useId()
  const show = (hovered || focused) && !dismissed

  return (
    <span
      className={`bar-tip ${className}`}
      style={style}
      tabIndex={0}
      aria-describedby={tipId}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false)
        setDismissed(false)
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false)
        setDismissed(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setDismissed(true)
      }}
    >
      {children}
      <span id={tipId} role="tooltip" className={`bar-tip-text ${align} ${show ? 'visible' : ''}`}>
        <strong>{title}</strong>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
    </span>
  )
}
