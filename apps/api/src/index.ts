import { serve } from '@hono/node-server'
import { createAdapters } from './adapters'
import { createApp } from './app'
import { loadConfig } from './config'
import { createLlm } from './llm'
import { createFileRejectionLog } from './rejections'

const config = loadConfig()
const llm = createLlm(config)
const adapters = createAdapters(config)
const app = createApp({
  config,
  llm,
  adapters,
  rejectionLog: createFileRejectionLog(config.REJECTION_LOG_PATH),
  now: () => Date.now(),
})

const server = serve({ fetch: app.fetch, port: config.PORT }, (info) => {
  console.log(
    JSON.stringify({
      level: 'info',
      msg: 'listening',
      port: info.port,
      provider: llm.name,
      adapters: adapters.map((adapter) => adapter.name),
    }),
  )
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
  })
}
