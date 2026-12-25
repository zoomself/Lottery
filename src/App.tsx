import { Suspense, useEffect, useMemo, useState } from 'react'
import { Activity, ChartColumn, ChartSpline, ChevronRight, CircleHelp, Dices, History, Target } from 'lucide-react'
import { beforeIssue, comparable, issue, regions, type Draw, type Index, type Mode, type Region, type YearInfo } from './model'
import { analyze } from './analysis/stats'
import { Balls, Options, Records } from './Controls'
import { IssuePicker, Picker } from './Picker'
import { Sheet, useSheet } from './Sheet'
import { Numbers } from './Numbers'
import { Distribution } from './Distribution'
import { Reference } from './Reference'
import { Forecast } from './Forecast'

const tabs = ['号码分析', '特码推演', '组合分布', '随机性对照', '历史开奖'] as const
const icons = [ChartSpline, Target, ChartColumn, Dices, History]
type Tab = typeof tabs[number]
type Archive = { years: YearInfo[]; draws: Draw[] }
const cache = new Map<Region, Archive>()
const files = new Map<string, Promise<Draw[]>>()
async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (!response.ok) throw new Error(path)
  return response.json()
}
function loadYears(type: Region, years: YearInfo[]) {
  return Promise.all(years.map(info => {
    const path = `${type}/${info.year}.json?v=${encodeURIComponent(info.updated)}`
    if (!files.has(path)) {
      files.set(path, get<Draw[]>(path).then(rows => {
        if (rows.length !== info.count || rows.some(d => d.type !== type || d.year !== info.year)) throw new Error('索引不一致')
        return rows
      }).catch(error => { files.delete(path); throw error }))
    }
    return files.get(path)!
  }))
}
function recent(years: YearInfo[], count: number) {
  let total = 0
  return years.filter(y => {
    const needed = total < count
    total += y.count
    return needed
  })
}
async function load(type: Region): Promise<Archive> {
  if (cache.has(type)) return cache.get(type)!
  const years = (await get<Index>('index.json'))[type]
  if (!years.length) throw new Error('暂无数据')
  const draws = (await loadYears(type, recent(years, 100))).reverse().flat()
  const archive = { years, draws }
  cache.set(type, archive)
  return archive
}

export default function App() {
  const [type, setType] = useState<Region>(2)
  const [tab, setTab] = useState<Tab>(tabs[0])
  return <>
    <header><div className="wrap top">
      <div className="brand"><span><Activity strokeWidth={2.5} size={25} /></span>港澳彩析</div>
      <div className="region" role="group" aria-label="彩种">
        {([2, 1] as const).map(t => <button key={t} aria-pressed={type === t}
          onClick={() => setType(t)}>{regions[t]}</button>)}
      </div>
      <nav aria-label="分析视图">{tabs.map((item, i) => {
        const Icon = icons[i]
        return <button key={item} aria-current={item === tab ? 'page' : undefined}
          onClick={() => setTab(item)}><Icon size={17} />{item}</button>
      })}</nav>
    </div></header>
    <main className="wrap">
      <RegionView key={type} {...{ type, tab, setTab }} />
    </main>
  </>
}

function RegionView({ type, tab, setTab }: {
  type: Region; tab: Tab; setTab: (v: Tab) => void
}) {
  const help = useSheet()
  const [archive, setArchive] = useState(cache.get(type))
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  const [full, setFull] = useState<Draw[]>()
  useEffect(() => {
    let active = true
    load(type).then(a => { if (active) setArchive(a) }).catch(() => { if (active) fail(true) })
    return () => { active = false }
  }, [type, attempt])
  useEffect(() => {
    if (!archive) return
    let active = true
    const valid = archive.years.filter(y => comparable(type, y.year))
    loadYears(type, valid).then(pages => {
      if (active) setFull(pages.flat().sort((a, b) => a.year - b.year || a.period - b.period))
    }).catch(() => { if (active) fail(true) })
    return () => { active = false }
  }, [type, archive])
  const latest = archive?.draws.at(-1)
  const home = tab === '号码分析'
  const stamp = archive && new Date(archive.years[0].updated).toLocaleString('sv-SE',
    { timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'short' })
  return <>
    {failed ? <div role="alert" className="panel empty">本地开奖数据加载失败。<button onClick={() => { fail(false); retry(attempt + 1) }}>重试</button></div>
      : !latest || !archive ? <div className="panel empty" role="status">正在加载{regions[type]}开奖数据…</div> : <>
        {home && <section className="panel latest">
          <div className="latestTitle">
            <span><i />最新开奖</span>
            <h1>{latest.year} 年第 {String(latest.period).padStart(3, '0')} 期</h1>
            <small>{latest.date}</small>
          </div>
          <Balls draw={latest} />
          <button className="link" onClick={() => setTab('历史开奖')}>历史开奖<ChevronRight size={16} /></button>
        </section>}
        <Dashboard {...{ type, tab, ...archive, full }} />
      </>}
    <footer>
      <button className="help" onClick={e => help.open(e.currentTarget)}><CircleHelp size={17} />数据说明</button>
    </footer>
    <Sheet dialog={help.dialog} label="数据说明" title="数据说明" cancel="关闭" wide onClose={help.close}>
      <div className="sheetBody">
        <p className="sheetMeta">
          {stamp && <>数据更新于 <time>{stamp}</time><br /></>}
          数据来源：<a href="https://49208.com/#/" target="_blank" rel="noreferrer">49208.com</a>
        </p>
        <p>来自 49208.com 的历史记录，非实时开奖。每期前 6 个为平码，最后 1 个为特码。生肖、波色、五行按当期开奖记录展示。</p>
        <p>打开页面默认只统计澳门彩票。切换彩种后，最新开奖、图表和历史记录都只显示当前彩种。香港 2002 年 7 月才改用 49 个号码，2002 年及以前仅供历史查询。重复或乱序的日期可能不显示，期次以年份和期号排序。</p>
        <p>出现率是所选号码出现的期数占样本期数的比例。遗漏只计算选定范围内连续未出现的期数，含首尾；缺期会中断连续统计。滚动出现率按每个完整窗口计算。相邻特码差值是连续两期特码号码差的绝对值，例如上期 10、本期 20，相差 10。</p>
        <p>特码推演里的前十推荐取当前统计范围推演排序的前 10 个号，放在下期特码概率下面。回看日期只切换推演和推荐，查看当时只用此前开奖做出的结果，以及该期开奖对照。购买回测、上期特码加减幅度和遗漏出现率也在特码推演里。加减幅度可选 1 至 24，用来对照这段样本的回测净收益。特码推演把频率、遗漏、重号、平码带出和属性转移合成 01–49 的概率，再用向前滚动的历史回测对照均匀分布。遗漏统计按当时已连续未出的期数分组，看下一期特码出现率。历史开奖页会按当前统计范围，把每期特码依次投进对应号码的桶里，方便看完整过程。更新时间表示最近一期所在数据文件的变更时间（北京时间）。历史统计和回测都不代表未来结果。</p>
        <p>仅供历史统计与回测，不代表未来开奖结果。</p>
      </div>
    </Sheet>
  </>
}

function Dashboard({ type, tab, years, draws, full }: Archive & {
  type: Region; tab: Tab; full?: Draw[]
}) {
  const [mode, setMode] = useState<Mode>('特码')
  const [scope, setScope] = useState('100')
  const [archiveYear, setArchiveYear] = useState('')
  const [n, select] = useState(draws.at(-1)!.balls[6].n)
  const [from, setFrom] = useState(issue(draws.at(-100) ?? draws[0]))
  const [to, setTo] = useState(issue(draws.at(-1)!))
  const [asOf, setAsOf] = useState<string | null>(null)
  const [span, setSpan] = useState(5)
  const history = tab === '历史开奖'
  const predicting = tab === '特码推演'
  const lookback = predicting ? asOf : null
  const range = history && archiveYear ? archiveYear : scope
  const [loaded, setLoaded] = useState(draws)
  const [failed, fail] = useState(false)
  const [retry, setRetry] = useState(0)
  const needed = useMemo(() => {
    const valid = years.filter(y => comparable(type, y.year))
    if (history && archiveYear) return years.filter(y => y.year === +archiveYear)
    if (predicting || lookback || range === 'all' || range === 'custom') return valid
    return +range > 1900 ? years.filter(y => y.year === +range) : recent(valid, +range)
  }, [years, range, type, predicting, lookback, history, archiveYear])
  const pending = useMemo(() => {
    const ready = new Set(loaded.map(d => d.year))
    return needed.filter(y => !ready.has(y.year))
  }, [needed, loaded])
  useEffect(() => {
    if (!pending.length) return
    let active = true
    fail(false)
    loadYears(type, pending).then(result => {
      if (active) setLoaded(prev => prev.concat(result.flat()).sort((a,b) => a.year - b.year || a.period - b.period))
    }).catch(() => { if (active) fail(true) })
    return () => { active = false }
  }, [type, pending, retry])
  const modern = useMemo(() => {
    const source = full?.length ? full : loaded
    const rows = source.filter(d => comparable(type, d.year))
    return lookback ? beforeIssue(rows, lookback) : rows
  }, [type, loaded, full, lookback])
  const comparableDraws = useMemo(() => (full?.length ? full : loaded).filter(d => comparable(type, d.year)),
    [type, loaded, full])
  const forecastHistory = useMemo(() => beforeIssue(comparableDraws, lookback), [comparableDraws, lookback])
  const waiting = (predicting && !full?.length)
    || (!!pending.length && !(full?.length && pending.every(y => comparable(type, y.year))))
  const rows = useMemo(() => {
    if (waiting) return []
    if (range === 'custom') return modern.filter(d => issue(d) >= from && issue(d) <= to)
    if (range === 'all') return modern
    if (+range > 1900) return (comparable(type, +range) ? modern : loaded).filter(d => d.year === +range)
    return modern.slice(-Number(range))
  }, [modern, loaded, waiting, range, from, to, type])
  const data = useMemo(() => history || predicting ? null : analyze(rows, mode), [rows, mode, history, predicting])
  const customRows = modern.length ? modern : loaded.filter(d => comparable(type, d.year))
  const gaps = years.flatMap(y => y.gaps.map(p => `${y.year}-${String(p).padStart(3, '0')}`))
    .filter(id => rows.length && (id >= issue(rows[0]) || ((range === 'all' || +range > 1900) && +id.slice(0,4) === rows[0].year)) && id <= issue(rows.at(-1)!))
  const key = `${mode}:${range}:${from}:${to}:${lookback ?? 'next'}`
  const target = lookback ? comparableDraws.find(d => issue(d) === lookback) : undefined
  const windowed = +range >= 30 && +range <= 300
  return <>
    <div className="filters">
      <label>统计范围
        <Picker label="统计范围" value={range} change={v => {
          if (+v > 1900 && !comparable(type, +v)) setArchiveYear(v)
          else { setArchiveYear(''); setScope(v) }
        }} options={[
          ...[30, 100, 300].map(v => ({ value: String(v), label: `近 ${v} 期` })),
          { value: 'all', label: '全部可比期次' },
          { value: 'custom', label: '自选期号' },
          ...years.filter(y => comparable(type, y.year)).map(y => ({ value: String(y.year), label: `${y.year} 年`, group: '按年份' })),
          ...(history && type === 1 ? years.filter(y => !comparable(type, y.year)).map(y =>
            ({ value: String(y.year), label: `${y.year} 年`, group: '早期档案 · 仅查询' })) : []),
        ]} />
      </label>
      {range === 'custom' && <div className="custom">
        <label>从
          <IssuePicker label="开始期号" value={from} rows={customRows} max={to}
            change={v => { setFrom(v); if (v > to) setTo(v) }} />
        </label>
        <label>至
          <IssuePicker label="结束期号" value={to} rows={customRows} min={from}
            change={v => { setTo(v); if (v < from) setFrom(v) }} />
        </label>
      </div>}
      {!predicting && <Options label="统计口径" items={['特码', '平码', '全部'] as const} value={mode} change={setMode} />}
      <small>{waiting ? '加载中…' : `${rows.length ? `${issue(rows[0])} 至 ${issue(rows.at(-1)!)} · ` : ''}共 ${rows.length} 期`}</small>
    </div>
    {gaps.length > 0 && <details className="notice"><summary>范围内有 {gaps.length} 个期号缺失或异常，连续统计已分段</summary>{gaps.join('、')}</details>}
    {history && <p className="note">{archiveYear && '早期档案仅供查询。'}号码筛选按「{mode}」匹配，开奖记录始终展示全部 7 个号码。</p>}
    <Suspense fallback={<div className="panel empty">加载图表中…</div>}>
      {waiting ? <div className="panel empty">{failed ? <button onClick={() => setRetry(retry + 1)}>加载失败，点击重试</button> : '正在读取年度数据…'}</div>
        : !rows.length ? <p className="panel empty">当前范围暂无记录。</p>
        : predicting ? (rows.length < 30
          ? <p className="panel empty">当前范围不足 30 期，无法推演。</p>
          : <Forecast key={key} history={forecastHistory} sample={rows} n={n} select={select}
            lookback={0} from={windowed ? Math.max(30, forecastHistory.length - +range) : 30}
            testHistory={windowed ? forecastHistory : rows} testLookback={windowed ? +range : 0}
            target={target} draws={comparableDraws} asOf={lookback} change={setAsOf}
            span={span} setSpan={setSpan} />)
        : !data ? <Records key={key} rows={rows} mode={mode} />
        : tab === '号码分析' ? <Numbers key={key} {...{ data, n, select }} />
        : tab === '组合分布' ? <Distribution data={data} />
        : <Reference key={key} {...{ data, n, select }} />}
    </Suspense>
  </>
}
