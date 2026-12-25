import { useEffect, useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import { width, type Analysis } from './analysis/stats'
import { trials, type simulate } from './analysis/simulate'
import { pad } from './model'
import { NumberPicker } from './Picker'

export function Reference({ data, n, select }: { data: Analysis; n: number; select: (n: number) => void }) {
  const [bands, setBands] = useState<ReturnType<typeof simulate>>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const worker = new Worker(new URL('./analysis/simulation.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = event => setBands(event.data)
    worker.onerror = () => setError(true)
    worker.postMessage({ size: width(data.mode), breaks: data.breaks })
    return () => worker.terminate()
  }, [data])
  const counts = data.stats.map(x => x.count)
  const measures = [
    [`${pad(n)} 号出现次数`, counts[n - 1], '次'],
    ['49 个号码最大频次差', Math.max(...counts) - Math.min(...counts), '次'],
    ['49 个号码中最长遗漏', Math.max(...data.stats.map(s => s.longest)), '期'],
    ['相邻两期重号总数', data.repeats.reduce((a, b) => a + b, 0), '个'],
  ] as const
  return <section className="panel reference">
    <div className="heading">
      <h2><ChartNoAxesCombined />随机性对照</h2>
      <label>单号 <NumberPicker label="单号" value={n} change={select} /></label>
    </div>
    <p>每期从 49 个号码中等概率、不放回抽出 7 个，各期独立。按当前 {data.rows.length} 期的分段和「{data.mode}」口径模拟 {trials} 组。</p>
    {error ? <p role="alert">模拟加载失败，请刷新后重试。</p> : !bands ? <p role="status">正在模拟…</p> :
      measures.map(([name, actual, unit], i) => {
        const { low, high } = bands[i]
        const end = Math.max(high, actual, 1) * 1.15
        const outside = actual < low || actual > high
        return <div className="measure" key={i}>
          <h3>{name}</h3>
          {i === 3 && !data.repeats.length ? <span>没有连续期次</span> : <>
            <strong className={outside ? 'warn' : ''}>{actual} {unit}</strong>
            <div className="band">
              <div style={{ left: `${low / end * 100}%`, width: `${(high - low) / end * 100}%` }} />
              <i className={outside ? 'outside' : ''} style={{ left: `${actual / end * 100}%` }} />
            </div>
            <span>95% 参考区间：{low} – {high} {unit}</span>
          </>}
        </div>
      })}
    <h3>如何理解这些结果</h3>
    <p>圆点是实际值，绿色带是模拟结果的中间 95%。橙色表示落在区间外，随机抽取也可能出现这种情况。样本越少，比例越容易波动。</p>
    <p>单号区间只适用于事先选定的号码。如果看过全部号码才选择最高或最低值，请参考全体号码的最大频次差。多次筛选更容易碰到极端结果。</p>
    <p>这些对照只能描述历史偏差，不能证明开奖是否使用固定算法，也不能预测下一期。</p>
  </section>
}
