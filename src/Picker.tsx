import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { issue, pad, type Draw } from './model'
import { Sheet, useSheet } from './Sheet'

export type PickOption = { value: string; label: string; group?: string; disabled?: boolean }

export function Picker({ label, value, options, change, className }: {
  label: string; value: string; options: PickOption[]; change: (v: string) => void; className?: string
}) {
  const sheet = useSheet()
  const current = options.find(o => o.value === value)
  const groups = [...new Set(options.map(o => o.group ?? ''))]
  return <>
    <button type="button" className={`pick${className ? ` ${className}` : ''}`} aria-label={label}
      aria-haspopup="dialog" onClick={e => sheet.open(e.currentTarget)}>
      <span>{current?.label ?? value}</span>
      <ChevronDown size={16} />
    </button>
    <Sheet dialog={sheet.dialog} label={label} title={label} onClose={sheet.close}>
      <div className="sheetList">
        {groups.map(group => <div key={group || 'main'} className="sheetGroup">
          {group && <small>{group}</small>}
          {options.filter(o => (o.group ?? '') === group).map(option =>
            <button key={option.value} type="button" disabled={option.disabled}
              className={option.value === value ? 'on' : ''}
              onClick={() => { change(option.value); sheet.close() }}>{option.label}</button>)}
        </div>)}
      </div>
    </Sheet>
  </>
}

export function IssuePicker({ label, value, rows, change, min, max }: {
  label: string; value: string; rows: Draw[]; change: (v: string) => void; min?: string; max?: string
}) {
  const sheet = useSheet()
  const years = useMemo(() => [...new Set(rows.map(d => d.year))].toReversed(), [rows])
  const current = rows.find(d => issue(d) === value)
  const [year, setYear] = useState(current?.year ?? rows.at(-1)?.year ?? 0)
  const allowed = (id: string) => (!min || id >= min) && (!max || id <= max)
  const open = (from: HTMLButtonElement) => {
    setYear(current?.year ?? rows.at(-1)?.year ?? years[0] ?? 0)
    sheet.open(from)
  }
  return <>
    <button type="button" className="pick" aria-label={label} aria-haspopup="dialog"
      disabled={!rows.length} onClick={e => open(e.currentTarget)}>
      <span>{value || '选择期号'}</span>
      <ChevronDown size={16} />
    </button>
    <Sheet dialog={sheet.dialog} label={label} title={label} onClose={sheet.close}>
      {years.length > 1 && <div className="issueYears" role="group" aria-label={`${label}年份`}>
        {years.map(item =>
          <button key={item} type="button" aria-pressed={year === item} onClick={() => setYear(item)}>{item}</button>)}
      </div>}
      <div className="issueList">
        {rows.filter(d => d.year === year).toReversed().map(d => {
          const id = issue(d)
          return <button key={id} type="button" disabled={!allowed(id)}
            className={value === id ? 'on' : ''}
            onClick={() => { change(id); sheet.close() }}>
            <b>{id}</b>
            <small>{d.date ?? '日期未展示'}</small>
          </button>
        })}
      </div>
    </Sheet>
  </>
}

export function NumberPicker({ label, value, change, disabled }: {
  label: string; value: number; change: (n: number) => void; disabled?: number
}) {
  const sheet = useSheet()
  return <>
    <button type="button" className="pick" aria-label={label} aria-haspopup="dialog"
      onClick={e => sheet.open(e.currentTarget)}>
      <span>{pad(value)}</span>
      <ChevronDown size={16} />
    </button>
    <Sheet dialog={sheet.dialog} label={label} title={label} onClose={sheet.close}>
      <div className="sheetNums">
        {Array.from({ length: 49 }, (_, i) => i + 1).map(n =>
          <button key={n} type="button" disabled={n === disabled} aria-pressed={n === value}
            className={n === value ? 'on' : ''}
            onClick={() => { change(n); sheet.close() }}>{pad(n)}</button>)}
      </div>
    </Sheet>
  </>
}
