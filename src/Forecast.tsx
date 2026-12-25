import { lazy, useEffect, useState } from 'react'
import { ChartNoAxesCombined, Grid2x2, MousePointerClick } from 'lucide-react'
import { issue, pad, type Draw } from './model'
import { numbers } from './analysis/stats'
import { payout, picks, rankOf, stake, topCuts, uniform, type Backtest, type Forecast as Live } from './analysis/forecast'
import { type Overdue } from './analysis/overdue'
import { Recommend } from './Recommend'
import { Near } from './Near'

const Chart = lazy(() => import('./Chart'))
const palette = ['#edf6f7', '#d9f1ed', '#bde8df', '#91d9ca', '#58c3b0', '#118376', '#087265', '#065650']

export function Forecast({ history, sample, lookback, from, testHistory, testLookback, n, select, target, draws, asOf, change, span, setSpan }: {
  history: Draw[]; sample: Draw[]; lookback: number; from: number; testHistory: Draw[]; testLookback: number
  n: number; select: (n: number) => void; target?: Draw; draws: Draw[]; asOf: string | null; change: (v: string | null) => void
  span: number; setSpan: (v: number) => void
}) {
  const [live, setLive] = useState<Live>()
  const [test, setTest] = useState<Backtest>()
  const [cold, setCold] = useState<Overdue>()
  const [error, setError] = useState(false)
  useEffect(() => {
    setLive(undefined)
    setTest(undefined)
    setCold(undefined)
    setError(false)
    const worker = new Worker(new URL('./analysis/forecast.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = event => { setLive(event.data.live); setTest(event.data.test); setCold(event.data.overdue) }
    worker.onerror = () => setError(true)
    worker.postMessage({ history, sample, lookback, from, testHistory, testLookback })
    return () => worker.terminate()
  }, [history, sample, lookback, from, testHistory, testLookback])
  if (error) return <p className="panel empty" role="alert">推演加载失败，请刷新后重试。</p>
  if (!live || !test || !cold) return <p className="panel empty" role="status">正在按历史开奖推演{target ? '当期' : '下期'}特码…</p>
  const values = live.probs.map(p => p * 100)
  const min = Math.min(...values), max = Math.max(...values)
  const rank = rankOf(live.probs, n)
  const gap = test.uniformLoss - test.logLoss
  return <div className="forecast">
    <div className="workspace">
      <section className="panel heat">
        <div className="heading">
          <h2><Grid2x2 />{target ? '当期特码概率' : '下期特码概率'}</h2>
          <small>{target ? `${target.date ?? ''} ${issue(target)} · 只用此前开奖` : `下一期 ${live.next}`}</small>
        </div>
        <p className="note">用近 {live.lookback} 期的频率、遗漏、重号、平码带出，以及奇偶、大小、波色、生肖、五行、尾数转移，合成 01–49 的概率。均匀随机时每个号码是 {(uniform * 100).toFixed(2)}%。</p>
        {target && <p className="note">当期特码 {pad(target.balls[6].n)}，推演排序第 {rankOf(live.probs, target.balls[6].n)} 名。</p>}
        <div className="matrix">
          {numbers.map(num => {
            const value = values[num - 1]
            const level = Math.round(7 * (value - min) / (max - min || 1))
            const place = live.ranked.indexOf(num) + 1
            const hit = target?.balls[6].n === num
            return <button key={num} className={hit ? 'hit' : ''} aria-pressed={n === num} onClick={() => select(num)}
              aria-label={`${pad(num)} 号，${target ? '当期' : '下期'}概率 ${value.toFixed(2)}%${place <= 10 ? `，排序第 ${place}` : ''}${hit ? '，当期特码' : ''}`}
              style={{ background: palette[level], color: level >= 5 ? 'white' : '#103e42' }}>
              {place <= 10 && <i className="rank">{place}</i>}
              <b>{pad(num)}</b><span>{value.toFixed(2)}%</span>
            </button>
          })}
        </div>
        <div className="heatFoot">
          <span><MousePointerClick size={15} />点击号码查看各维度</span>
          <div>{min.toFixed(2)}%<div className="scale">{palette.map(color =>
            <i key={color} style={{ background: color }} />)}</div>{max.toFixed(2)}%</div>
        </div>
      </section>
      <Recommend draws={draws} past={sample} live={live} asOf={asOf} change={change} />
      <section className="panel detail">
        <div className="heading">
          <h2><b className="selected">{pad(n)}</b>号码推演</h2>
          <small>当前排序第 {rank} / 49</small>
        </div>
        <div className="metrics">
          {([['合成概率', values[n - 1].toFixed(2), '%'], ['相对均匀', (live.probs[n - 1] / uniform).toFixed(2), '倍'],
            ['排序', rank, ''], ['均匀概率', (uniform * 100).toFixed(2), '%']] as const).map(([label, value, suffix]) =>
            <div key={label}>{label}<strong>{value}<small>{suffix}</small></strong></div>)}
        </div>
        <div className="dims">
          {live.dimensions.map(dim => {
            const p = dim.probs[n - 1] * 100
            return <div key={dim.name}>
              <span>{dim.name}</span>
              <div><i style={{ width: `${Math.min(100, p / Math.max(...dim.probs) * 100)}%` }} /></div>
              <b>{p.toFixed(2)}%</b>
            </div>
          })}
        </div>
      </section>
    </div>
    <section className="panel">
      <div className="heading"><h2><ChartNoAxesCombined />概率分布</h2><small>虚线为均匀概率 {(uniform * 100).toFixed(2)}%</small></div>
      <Chart title="下期特码概率" labels={numbers.map(pad)} values={values} selected={n} select={select}
        expected={uniform * 100} unit="%" height={230} />
    </section>
    <section className="panel backtest">
      <div className="heading">
        <h2>历史回测</h2>
        <small>向前滚动 {test.trials} 期，每期只用当时已有记录</small>
      </div>
      <div className="metrics">
        {topCuts.map(k => <div key={k}>前 {k} 名命中
          <strong>{test.hits[k]}<small> / {test.trials}</small></strong>
          <small>随机期望 {test.baseline[k].toFixed(1)}</small>
        </div>)}
        <div>实际号码平均排名
          <strong>{test.meanRank.toFixed(1)}</strong>
          <small>随机期望 {test.baselineRank}</small>
        </div>
      </div>
      <p>对数损失 {test.logLoss.toFixed(3)}，均匀分布为 {test.uniformLoss.toFixed(3)}。实际开出号码的平均预测概率为 {(test.meanProb * 100).toFixed(2)}%。
        {Math.abs(gap) < 0.01 ? ' 两者非常接近，这段样本看不出稳定优势。' : gap > 0 ? ' 这段回测里，合成概率的对数损失略低于均匀分布。' : ' 这段回测里，合成概率的对数损失高于均匀分布。'}</p>
      <div className="profitBlock">
        <h3>按前十购买回测</h3>
        <div className="metrics">
          <div>回测期数<strong>{test.trials}<small>期</small></strong></div>
          <div>前十命中<strong>{test.hits[10]}<small> / {test.trials}</small></strong></div>
          <div>总投入<strong>{test.cost}<small>元</small></strong></div>
          <div>净收益<strong className={test.profit < 0 ? 'warn' : ''}>{test.profit > 0 ? '+' : ''}{test.profit} 元</strong></div>
        </div>
        <p>每期买前十名各 {stake} 元，共 {picks * stake} 元。特码落在这 10 个号里，返还 {payout} 元；否则这 {picks * stake} 元全部输掉。这段共返还 {test.returned} 元。若每期随机抽 10 个号，期望净收益约为 {test.expectedProfit > 0 ? '+' : ''}{test.expectedProfit.toFixed(0)} 元。</p>
      </div>
      <p>回测只说明这套加权在过去样本上的表现。开奖若接近独立随机，历史统计不能稳定提高下一期命中率。</p>
    </section>
    <Near history={testHistory} sample={sample} from={from} target={target} span={span} change={setSpan} />
    <section className="panel overdue">
      <div className="heading">
        <h2>遗漏与下期出现率</h2>
        <small>全部可比 {cold.draws} 期 · 均匀概率 {(uniform * 100).toFixed(2)}%</small>
      </div>
      <p className="note">把每个号码按当时已经连续未出的期数分组，再看下一期特码是否开出该号。若遗漏越久越容易出，长遗漏组的出现率应明显高于 2.04%。</p>
      <div className="bars">
        {cold.buckets.map(bucket => {
          const rate = bucket.rate * 100
          const top = Math.max(...cold.buckets.map(b => b.rate * 100), uniform * 100)
          return <div key={bucket.name}>
            <span>{bucket.name}</span>
            <div><i style={{ width: `${100 * rate / top}%` }} /></div>
            <b>{rate.toFixed(2)}%</b>
            <small>{bucket.hits}/{bucket.trials}</small>
          </div>
        })}
      </div>
      <div className="metrics">
        <div>当前遗漏最长
          <strong>{pad(cold.current[0].n)}<small> · {cold.current[0].missed} 期</small></strong>
        </div>
        <div>买当期最冷 1 个
          <strong>{(cold.longest.rate * 100).toFixed(2)}%</strong>
          <small>命中 {cold.longest.hits} / {cold.longest.trials}</small>
        </div>
        <div>买当期最冷 10 个
          <strong>{(cold.coldTen.rate * 100).toFixed(1)}%</strong>
          <small>随机期望 {(1000 / 49).toFixed(1)}%</small>
        </div>
        <div>均匀单号概率
          <strong>{(uniform * 100).toFixed(2)}%</strong>
          <small>1 / 49</small>
        </div>
      </div>
      <p>当前遗漏最长的 10 个号：{cold.current.slice(0, 10).map(x => `${pad(x.n)}（${x.missed}期）`).join('、')}。</p>
      <p>各组出现率都在 2% 附近上下波动，没有随遗漏变长而稳定升高。遗漏长只说明它已经很久没出，下一期仍接近每号 1/49。</p>
    </section>
  </div>
}
