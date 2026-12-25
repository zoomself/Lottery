import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { issue, pad, type Draw } from './model'

const bins = Array.from({ length: 49 }, (_, i) => i + 1)
const pace = { 慢: 780, 中: 420, 快: 160, 很快: 55 } as const
const speeds = ['慢', '中', '快', '很快'] as const
type Speed = typeof speeds[number]

const special = (d: Draw) => d.balls[6] ?? d.balls.at(-1)!
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function pile(rows: Draw[], n: number, limit = 5) {
  const hits: number[] = []
  for (const d of rows) if (special(d).n === n) hits.push(special(d).color)
  return hits.slice(-limit)
}

export function Drop({ rows }: { rows: Draw[] }) {
  const quiet = useMemo(reduced, [])
  const [step, setStep] = useState(quiet ? rows.length : 0)
  const [playing, setPlaying] = useState(!quiet && rows.length > 0)
  const [speed, setSpeed] = useState<Speed>(rows.length > 300 ? '很快' : rows.length > 100 ? '快' : '中')
  const [falling, setFalling] = useState<Draw | null>(null)
  const shown = useMemo(() => rows.slice(0, step), [rows, step])
  const counts = useMemo(() => {
    const next = Array.from({ length: 50 }, () => 0)
    for (const d of shown) next[special(d).n]++
    return next
  }, [shown])
  const current = falling ?? rows[Math.min(step, rows.length - 1)]
  const done = step >= rows.length
  const wait = quiet ? 0 : pace[speed]

  useEffect(() => {
    if (quiet) {
      setStep(rows.length)
      setPlaying(false)
      setFalling(null)
      return
    }
    if (step >= rows.length) {
      setFalling(null)
      setPlaying(false)
      return
    }
    if (!playing) return
    const draw = rows[step]
    setFalling(draw)
    const timer = window.setTimeout(() => {
      setFalling(null)
      setStep(s => s + 1)
    }, wait)
    return () => window.clearTimeout(timer)
  }, [playing, step, rows, wait, quiet])

  const replay = () => {
    setFalling(null)
    setStep(0)
    setPlaying(true)
  }
  const finish = () => {
    setFalling(null)
    setStep(rows.length)
    setPlaying(false)
  }
  const toggle = () => {
    if (done) return replay()
    if (playing) {
      setPlaying(false)
      if (falling) {
        setFalling(null)
        setStep(s => Math.min(rows.length, s + 1))
      }
      return
    }
    setPlaying(true)
  }

  return <section className="panel drop">
    <div className="heading">
      <h2>特码入桶 <small>共 {rows.length} 期</small></h2>
      <div className="dropTools">
        <div className="options" role="group" aria-label="投放速度">
          {speeds.map(item =>
            <button key={item} type="button" aria-pressed={item === speed} onClick={() => setSpeed(item)}>{item}</button>)}
        </div>
        <button type="button" className="dropBtn" onClick={toggle} aria-label={playing ? '暂停投放' : done ? '重新投放' : '继续投放'}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
          {playing ? '暂停' : done ? '重播' : '继续'}
        </button>
        {!done && <button type="button" className="dropBtn" onClick={replay} aria-label="重新投放">
          <RotateCcw size={16} />重播
        </button>}
        <button type="button" className="dropBtn" onClick={finish} disabled={done && !falling} aria-label="直接看结果">
          <SkipForward size={16} />看结果
        </button>
      </div>
    </div>
    <p className="dropNow" aria-live="polite">
      {done && !falling
        ? `已投完 ${rows.length} 期，桶里是当前范围的特码次数。`
        : current
          ? <>正在投 <b>{issue(current)}</b> 期{current.date ? ` · ${current.date}` : ''} · 特码 <b className={`ball c${special(current).color}`}>{pad(special(current).n)}</b></>
          : '当前范围暂无记录。'}
    </p>
    <div className="dropMeter" aria-hidden="true"><i style={{ width: `${rows.length ? (step / rows.length) * 100 : 0}%` }} /></div>
    <div className="dropGrid">
      {bins.map(n => {
        const hit = falling && special(falling).n === n
        const balls = pile(shown, n)
        return <div key={n} className={`dropBin${hit ? ' on' : ''}${counts[n] ? ' filled' : ''}`}>
          <b>{pad(n)}</b>
          <div className="dropLane">
            {hit && <i className={`dropMini fly c${special(falling).color}`}
              style={{ animationDuration: `${Math.max(40, wait * 0.78)}ms` }} />}
          </div>
          <div className="dropWell">
            {balls.map((color, i) => <i key={`${n}-${step}-${i}`} className={`dropMini c${color}`} />)}
          </div>
          <small>{counts[n]} 次</small>
        </div>
      })}
    </div>
  </section>
}
