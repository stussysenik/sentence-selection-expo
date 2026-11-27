import { createInterface } from 'node:readline'
import { createMcpHandler } from './server'

const handler = createMcpHandler({
  apiUrl: process.env.MCP_API_URL ?? 'http://localhost:8787',
  tenantId: process.env.MCP_TENANT_ID ?? 'local',
})

const lines = createInterface({
  input: process.stdin,
  crlfDelay: Number.POSITIVE_INFINITY,
})

lines.on('line', (line) => {
  if (!line.trim()) return
  let message: Parameters<typeof handler.handle>[0]
  try {
    message = JSON.parse(line) as typeof message
  } catch {
    return
  }
  void handler.handle(message).then((response) => {
    if (response) process.stdout.write(`${JSON.stringify(response)}\n`)
  })
})
