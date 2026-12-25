import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { runSync } from './scripts/sync.ts'

function refreshSync(): Plugin {
  let pending: Promise<void> | null = null
  const refresh = () => pending ??= runSync().then(changed => {
    if (changed) console.log(`首页刷新已回填 ${changed} 个年度文件`)
  }).catch(error => {
    console.error('首页刷新回填失败，继续使用本地数据', error)
  }).finally(() => { pending = null })
  const attach = (middlewares: { use: (fn: (req: { method?: string; url?: string }, res: unknown, next: () => void) => void) => void }) => {
    middlewares.use((req, _res, next) => {
      const url = req.url?.split('?')[0]
      if (req.method === 'GET' && (url === '/' || url === '/index.html')) {
        refresh().then(next, next)
        return
      }
      next()
    })
  }
  return {
    name: 'refresh-sync',
    configureServer(server) { attach(server.middlewares) },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), refreshSync(), {
    name: 'public-sans-license',
    generateBundle() {
      this.emitFile({
        type: 'asset', fileName: 'Public-Sans-OFL.txt',
        source: readFileSync('node_modules/@fontsource-variable/public-sans/LICENSE'),
      })
    },
  }],
  server: {
    watch: { ignored: ['**/public/data/**'] },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'zrender', test: /node_modules[\\/]zrender[\\/]/ }] },
      },
    },
  },
})
