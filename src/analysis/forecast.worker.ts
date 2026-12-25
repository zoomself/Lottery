import { backtest, forecast } from './forecast'
import { overdue } from './overdue'
import type { Draw } from '../model'

export type ForecastJob = {
  history: Draw[]; sample?: Draw[]; lookback: number; from: number
  testHistory?: Draw[]; testLookback?: number; all?: boolean
}

self.onmessage = ({ data }: MessageEvent<ForecastJob>) => {
  const sample = data.sample ?? data.history
  const live = forecast(sample, data.lookback)
  const test = backtest(data.testHistory ?? sample, data.testLookback ?? data.lookback, data.from)
  const all = data.all ? backtest(data.testHistory ?? sample, data.testLookback ?? data.lookback, 30) : undefined
  self.postMessage({ live, test, all, overdue: overdue(data.history) })
}
