import { simulate, type Input } from './simulate'

self.onmessage = ({ data }: MessageEvent<Input>) => self.postMessage(simulate(data))
