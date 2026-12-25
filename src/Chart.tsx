import { useEffect, useRef } from 'react'
import { init, use, type EChartsCoreOption } from 'echarts/core'
import { LineChart, BarChart, HeatmapChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, VisualMapComponent, MarkLineComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([LineChart, BarChart, HeatmapChart, GridComponent, TooltipComponent,
  VisualMapComponent, MarkLineComponent, CanvasRenderer])

type Props = {
  title: string; labels: string[]; values: (number | null)[]; height?: number
  trend?: boolean; unit?: string; expected?: number; pairs?: number[][]; selected?: number
  select?: (n: number) => void
}
export default function Chart({ title, labels, values, trend, expected, pairs, unit = '次',
  height = 210, selected, select }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    const chart = init(el)
    const category = { type: 'category', data: labels, axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: '#647583', hideOverlap: true, margin: 13, fontSize: 11 } }
    const options: EChartsCoreOption = {
      animation: false,
      grid: { top: 18, left: 39, bottom: 32, right: trend ? 32 : 12 },
      tooltip: { trigger: 'axis', confine: true, valueFormatter: (v: number | null) => v == null ? '—' : (unit === '%' ? v.toFixed(2) : v) + unit },
      xAxis: { ...category, boundaryGap: !trend },
      yAxis: { type: 'value', min: 0, minInterval: unit === '%' ? 0 : 1, splitNumber: 4,
        axisLabel: { color: '#647583', formatter: trend || unit === '%' ? '{value}%' : '{value}', fontSize: 11 },
        splitLine: { lineStyle: { type: 'dashed', color: '#dee7ea' } } },
      series: [{
        type: trend ? 'line' : 'bar', name: title, data: values, barMaxWidth: 36,
        symbolSize: 5, showSymbol: values.filter(x => x != null).length <= 20, smooth: false,
        itemStyle: { borderRadius: [4, 4, 0, 0], color: selected
          ? ({ dataIndex }: {dataIndex: number}) => dataIndex + 1 === selected ? '#075e57' : '#6fc5b6'
          : '#0b9483' },
        lineStyle: { width: 2.5, color: '#069684' },
        areaStyle: trend ? { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [{ offset: 0, color: '#62d7bc88' }, { offset: 1, color: '#62d7bc09' }] } } : undefined,
        markLine: expected == null ? undefined : { symbol: 'none', silent: true, label: { show: false },
          lineStyle: { color: '#dd9138', type: 'dashed' }, data: [{ yAxis: expected }] },
      }],
    }
    if (pairs) {
      const cells = pairs.flatMap((row, i) => row.map((v, j) => [i, j, v]).filter(([x, y]) => x !== y))
      options.yAxis = category
      options.visualMap = { min: 0, max: Math.max(1, ...cells.map(v => v[2])), show: false,
        inRange: { color: ['#eff7f7', '#83d2c2', '#006454'] } }
      options.tooltip = { confine: true, formatter: ({ value: [x, y, n] }: {value: number[]}) =>
        `${labels[x]} 与 ${labels[y]} 同期出现 ${n} 次` }
      options.series = [{ type: 'heatmap', data: cells, emphasis: { itemStyle: { borderWidth: 2, borderColor: '#213940' } } }]
    }
    chart.setOption(options)
    if (select) chart.on('click', p => select(p.dataIndex + 1))
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(el)
    return () => { observer.disconnect(); chart.dispose() }
  }, [title, labels, values, trend, unit, expected, pairs, selected, select])
  return <div ref={ref} role="img" aria-label={title} style={{ height, width: '100%', minWidth: 0 }} />
}
