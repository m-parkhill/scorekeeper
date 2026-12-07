import { useEffect, useRef } from 'react'

interface Props {
  /** null = not chosen yet: the strip sits at `start`, dimmed, until swiped or tapped. */
  value: number | null
  /** Where the strip sits while value is null. */
  start?: number
  onChange(n: number): void
  min?: number
  max: number
  label: string
}

/** Width of one number cell, in px. Must match `.scroll-picker-item` in globals.css. */
const ITEM = 56

/**
 * A horizontal strip of numbers that snaps to the one in the middle.
 * Swipe to scroll through, or tap a number to jump to it. Arrow keys work too.
 * While unset, tapping the middle number (or Enter/Space) confirms it.
 */
export function ScrollPicker({ value, start = 0, onChange, min = 0, max, label }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const first = useRef(true)
  /** Set while we're scrolling to a value ourselves, so the in-between numbers aren't picked. */
  const target = useRef<number | null>(null)
  const count = max - min + 1
  /** The number in the middle: the value, or the starting point while unset. */
  const pos = Math.min(max, Math.max(min, value ?? start))

  const centered = () => {
    const el = ref.current
    if (!el) return pos
    return Math.min(max, Math.max(min, min + Math.round(el.scrollLeft / ITEM)))
  }

  // Bring the value to the middle when it changes from outside (a tap, an
  // arrow key, or opening the form). Changes that came from scrolling are
  // already in the middle, so this leaves them alone. The scroll events this
  // causes are ignored until it arrives, so they don't count as a choice.
  useEffect(() => {
    const el = ref.current
    const wasFirst = first.current
    first.current = false
    if (!el || centered() === pos) return
    target.current = pos
    el.scrollTo({ left: (pos - min) * ITEM, behavior: wasFirst ? 'instant' : 'smooth' })
  }, [pos, min])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const onScroll = () => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const n = centered()
      if (target.current !== null) {
        if (n === target.current) target.current = null
        return
      }
      if (n !== value) onChange(n)
    })
  }

  const step = (d: number) => onChange(Math.min(max, Math.max(min, pos + d)))

  return (
    <div className={`scroll-picker ${value === null ? 'unset' : ''}`}>
      <div
        ref={ref}
        className="scroll-picker-track"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value === null ? 'Not set' : undefined}
        onScroll={onScroll}
        // A finger or wheel takes over from any scroll we started.
        onPointerDown={() => (target.current = null)}
        onTouchStart={() => (target.current = null)}
        onWheel={() => (target.current = null)}
        onKeyDown={(e) => {
          const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key]
          if (d) {
            e.preventDefault()
            step(d)
          } else if (value === null && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            onChange(pos)
          } else if (e.key === 'Home') {
            e.preventDefault()
            onChange(min)
          } else if (e.key === 'End') {
            e.preventDefault()
            onChange(max)
          }
        }}
      >
        {Array.from({ length: count }, (_, i) => {
          const n = min + i
          const dist = Math.abs(n - pos)
          return (
            <button
              key={n}
              type="button"
              tabIndex={-1}
              aria-hidden
              className={`scroll-picker-item ${dist === 0 ? 'selected' : dist === 1 ? 'near' : ''}`}
              onClick={() => onChange(n)}
            >
              {n}
            </button>
          )
        })}
      </div>
    </div>
  )
}
