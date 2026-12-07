import { useEffect, useRef } from 'react'

interface Props {
  value: number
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
 */
export function ScrollPicker({ value, onChange, min = 0, max, label }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const first = useRef(true)
  /** Set while we're scrolling to a value ourselves, so the in-between numbers aren't picked. */
  const target = useRef<number | null>(null)
  const count = max - min + 1

  const centered = () => {
    const el = ref.current
    if (!el) return value
    return Math.min(max, Math.max(min, min + Math.round(el.scrollLeft / ITEM)))
  }

  // Bring the value to the middle when it changes from outside (a tap, an
  // arrow key, or opening the form). Changes that came from scrolling are
  // already in the middle, so this leaves them alone.
  useEffect(() => {
    const el = ref.current
    if (!el || centered() === value) {
      first.current = false
      return
    }
    target.current = first.current ? null : value
    el.scrollTo({ left: (value - min) * ITEM, behavior: first.current ? 'instant' : 'smooth' })
    first.current = false
  }, [value, min])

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

  const step = (d: number) => onChange(Math.min(max, Math.max(min, value + d)))

  return (
    <div className="scroll-picker">
      <div
        ref={ref}
        className="scroll-picker-track"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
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
          const dist = Math.abs(n - value)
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
