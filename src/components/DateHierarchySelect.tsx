import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { allDates, buildDateTree, describeSelection } from '../utils/dateSelection'
import type { DateNode } from '../utils/dateSelection'

interface DateHierarchySelectProps {
  label: string
  // Selected ISO dates (YYYY-MM-DD).
  value: string[]
  onChange: (value: string[]) => void
}

function TriStateCheckbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate: boolean; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return <input ref={ref} type="checkbox" checked={checked} aria-label={label} onChange={onChange} />
}

// Power BI style date hierarchy slicer: Year > Month > Date, each level selectable and expandable.
export function DateHierarchySelect({ label, value, onChange }: DateHierarchySelectProps) {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const first = [...value].sort()[0]
    return new Set(first ? [first.slice(0, 4)] : [])
  })
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const tree = buildDateTree()
  const selected = useMemo(() => new Set(value), [value])
  const total = useMemo(() => allDates().length, [])

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const summary = selected.size === total ? 'All' : selected.size === 0 ? 'None' : describeSelection(value)

  const apply = (next: Set<string>) => onChange([...next].sort())

  const toggleNode = (node: DateNode) => {
    const next = new Set(selected)
    const full = node.dates.every((d) => next.has(d))
    for (const date of node.dates) {
      if (full) next.delete(date)
      else next.add(date)
    }
    apply(next)
  }

  const toggleExpanded = (key: string) => {
    const next = new Set(expanded)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setExpanded(next)
  }

  const state = (node: DateNode) => {
    const count = node.dates.filter((d) => selected.has(d)).length
    return { checked: count === node.dates.length, indeterminate: count > 0 && count < node.dates.length }
  }

  const renderBranch = (node: DateNode, level: 'year' | 'month') => {
    const isOpen = expanded.has(node.key)
    const { checked, indeterminate } = state(node)
    const Chevron = isOpen ? ChevronDown : ChevronRight
    const childId = `${id}-${node.key}`
    return (
      <div key={node.key} className={`date-branch ${level}`}>
        <div className="date-row">
          <button type="button" className="date-expand" aria-expanded={isOpen} aria-controls={childId} aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${node.fullLabel}`} onClick={() => toggleExpanded(node.key)}>
            <Chevron size={14} aria-hidden="true" />
          </button>
          <label className="date-label">
            <TriStateCheckbox checked={checked} indeterminate={indeterminate} onChange={() => toggleNode(node)} label={node.fullLabel} />
            <span>{node.label}</span>
          </label>
        </div>
        <div id={childId} hidden={!isOpen}>
          {isOpen && (level === 'year' ? node.children.map((month) => renderBranch(month, 'month')) : node.children.map((day) => (
            <label key={day.key} className="date-day">
              <input type="checkbox" checked={selected.has(day.key)} aria-label={day.fullLabel} onChange={() => toggleNode(day)} />
              <span>{day.label}</span>
            </label>
          )))}
        </div>
      </div>
    )
  }

  const allSelected = selected.size === total

  return (
    <div
      className="filter-field"
      ref={ref}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <span id={`${id}-label`} className="filter-label">{label}</span>
      <button
        type="button"
        className={`select-trigger ${open ? 'open' : ''}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen(!open)}
      >
        <span id={`${id}-value`}>{summary}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div id={`${id}-menu`} role="group" aria-label={label} className="select-menu date-menu">
          <label className="select-option select-all">
            <input type="checkbox" checked={allSelected} onChange={() => onChange(allSelected ? [] : allDates())} />
            <span>Select all</span>
          </label>
          {tree.map((year) => renderBranch(year, 'year'))}
        </div>
      )}
    </div>
  )
}
