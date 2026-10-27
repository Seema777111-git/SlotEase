import { useEffect, useRef, useState } from 'react'

/**
 * The hero object: a booking day set as a railway split-flap board, tilted in real 3D.
 * Each character is a flap that turns over (rotateX) when its letter changes; the board cycles
 * through three businesses' days. Reduced motion: no tilt, no turning, the first day only.
 */

export interface BoardRow {
  time: string // "17:30"
  name: string
  service: string
  status: 'BOOKED' | 'DONE' | 'TAKEN' | 'BREAK' | 'FREE'
}

export interface BoardDay {
  title: string
  rows: BoardRow[]
}

const W = { time: 5, name: 10, service: 14, status: 6 }
const pad = (s: string, n: number) => s.toUpperCase().slice(0, n).padEnd(n, ' ')

function Flap({ char, delay }: { char: string; delay: number }) {
  const [shown, setShown] = useState(char)
  const [prev, setPrev] = useState(char)
  const [turning, setTurning] = useState(false)
  useEffect(() => {
    if (char === shown) return
    const t = setTimeout(() => {
      setPrev(shown)
      setShown(char)
      setTurning(true)
    }, delay)
    return () => clearTimeout(t)
  }, [char, delay, shown])
  return (
    <span className="lp-flap" data-turning={turning || undefined} onAnimationEnd={() => setTurning(false)}>
      <span className="lp-flap-top">{shown}</span>
      <span className="lp-flap-bottom">{turning ? prev : shown}</span>
      {turning ? (
        <>
          <span className="lp-flap-leaf lp-flap-leaf-out">{prev}</span>
          <span className="lp-flap-leaf lp-flap-leaf-in">{shown}</span>
        </>
      ) : null}
    </span>
  )
}

function Cells({ text, width, row, col }: { text: string; width: number; row: number; col: number }) {
  return (
    <span className="lp-cells">
      {pad(text, width)
        .split('')
        .map((c, i) => (
          <Flap key={i} char={c} delay={row * 90 + (col + i) * 18} />
        ))}
    </span>
  )
}

export function SplitFlapBoard({ days, interval = 6000 }: { days: BoardDay[]; interval?: number }) {
  const [index, setIndex] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') setIndex((i) => (i + 1) % days.length)
    }, interval)
    return () => clearInterval(id)
  }, [days.length, interval, reduce])

  // Pointer parallax on desktop: the board turns a few degrees toward the cursor.
  useEffect(() => {
    const el = ref.current
    if (!el || reduce || !window.matchMedia('(pointer: fine)').matches) return
    const move = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth - 0.5
      const y = e.clientY / window.innerHeight - 0.5
      el.style.setProperty('--tilt-y', `${-14 + x * 10}deg`)
      el.style.setProperty('--tilt-x', `${8 - y * 8}deg`)
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [reduce])

  const day = days[index]
  const rows = Array.from({ length: 6 }, (_, i) => day.rows[i] ?? { time: '', name: '', service: '', status: 'FREE' as const })

  return (
    <div
      className="lp-board-stage"
      role="img"
      aria-label={`A departure board showing ${day.title}: ${day.rows.map((r) => `${r.time} ${r.name || r.service} ${r.status.toLowerCase()}`).join(', ')}`}
    >
      <div ref={ref} className="lp-board">
        <div className="lp-board-head">
          <span className="lp-board-title">
            <Cells text={day.title} width={24} row={0} col={0} />
          </span>
          <span className="lp-board-clock" />
        </div>
        <div className="lp-board-rows">
          {rows.map((r, i) => (
            <div key={i} className="lp-board-row" data-status={r.status}>
              <Cells text={r.time} width={W.time} row={i + 1} col={0} />
              <Cells text={r.name} width={W.name} row={i + 1} col={6} />
              <Cells text={r.service} width={W.service} row={i + 1} col={17} />
              <Cells text={r.status} width={W.status} row={i + 1} col={32} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
