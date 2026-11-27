/** Minimal MCP stdio server: JSON-RPC 2.0 over newline-delimited messages. */

import { verifyUnit, type EvidenceUnit } from '@repo/core'

export type McpDeps = {
  apiUrl: string
  tenantId?: string
  fetchImpl?: typeof fetch
}

type JsonRpcRequest = {
  jsonrpc?: string
  id?: string | number
  method?: string
  params?: Record<string, unknown>
}

const TOOLS = [
  {
    name: 'ingest_source',
    description: 'Ingest a file into pointer-bearing evidence units',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'File name including extension' },
        content: { type: 'string', description: 'UTF-8 file content' },
        sidecar: { type: 'string', description: 'Optional SRT or VTT transcript' },
      },
      required: ['name', 'content'],
    },
  },
  {
    name: 'select_sentences',
    description: 'Select verbatim sentences with citations from the evidence store',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        strategy: {
          type: 'string',
          enum: ['none', 'lexical_floor', 'top_k_lexical'],
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'verify_answer',
    description: 'Check that a span round-trips to its source bytes',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        sourceText: { type: 'string' },
        start: { type: 'number' },
        end: { type: 'number' },
      },
      required: ['text', 'sourceText', 'start', 'end'],
    },
  },
  {
    name: 'replay_decision',
    description: 'Recompute a decision trace and verify its hash',
    inputSchema: {
      type: 'object',
      properties: {
        events: { type: 'array', items: { type: 'object' } },
        traceHash: { type: 'string' },
      },
      required: ['events', 'traceHash'],
    },
  },
  {
    name: 'search_web',
    description: 'Retrieve cited web sources through the configured adapters',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
  },
] as const

function textResult(value: unknown, isError = false) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value) }],
    isError,
  }
}

export function createMcpHandler(deps: McpDeps) {
  const doFetch = deps.fetchImpl ?? fetch
  const apiUrl = deps.apiUrl.replace(/\/$/, '')
  const tenantId = deps.tenantId ?? 'local'

  async function post(path: string, body: unknown): Promise<unknown> {
    const response = await doFetch(`${apiUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-tenant-id': tenantId },
      body: JSON.stringify(body),
    })
    return { status: response.status, body: await response.json() }
  }

  async function callTool(
    name: string,
    args: Record<string, unknown>,
  ): Promise<ReturnType<typeof textResult>> {
    try {
      if (name === 'ingest_source') {
        const file = new File(
          [String(args.content ?? '')],
          String(args.name ?? 'source.txt'),
        )
        const form = new FormData()
        form.append('files', file)
        if (typeof args.sidecar === 'string' && args.sidecar) {
          form.append('files', new File([args.sidecar], 'transcript.vtt'))
        }
        const response = await doFetch(`${apiUrl}/api/ingest`, {
          method: 'POST',
          headers: { 'x-tenant-id': tenantId },
          body: form,
        })
        return textResult(await response.json(), !response.ok)
      }

      if (name === 'select_sentences' || name === 'search_web') {
        const body = await post('/api/select', {
          query: String(args.query ?? ''),
          strategy: args.strategy,
        })
        return textResult(body, (body as { status: number }).status !== 200)
      }

      if (name === 'verify_answer') {
        const pointer = {
          kind: 'text' as const,
          start: Number(args.start),
          end: Number(args.end),
        }
        const unit: EvidenceUnit = {
          id: 'mcp-verify',
          sourceId: 'mcp',
          text: String(args.text ?? ''),
          pointer,
          version: {
            contentHash: 'mcp',
            parserVersion: 'mcp-1',
            capturedAt: '2026-11-25',
          },
        }
        return textResult(verifyUnit(unit, String(args.sourceText ?? '')))
      }

      if (name === 'replay_decision') {
        const body = await post('/api/replay', {
          events: args.events,
          traceHash: String(args.traceHash ?? ''),
        })
        return textResult(body, (body as { status: number }).status !== 200)
      }

      return textResult({ error: `unknown_tool:${name}` }, true)
    } catch (error) {
      return textResult(
        { error: error instanceof Error ? error.message : 'tool_failed' },
        true,
      )
    }
  }

  return {
    async handle(message: JsonRpcRequest): Promise<Record<string, unknown> | null> {
      if (message.jsonrpc !== '2.0' || message.method === undefined) return null
      if (message.id === undefined) return null // notifications

      const base = { jsonrpc: '2.0', id: message.id }
      if (message.method === 'initialize') {
        return {
          ...base,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: 'sentence-selection', version: '0.2.0' },
          },
        }
      }
      if (message.method === 'ping') return { ...base, result: {} }
      if (message.method === 'tools/list')
        return { ...base, result: { tools: TOOLS } }
      if (message.method === 'tools/call') {
        const params = message.params ?? {}
        const name = String(params.name ?? '')
        const args =
          params.arguments && typeof params.arguments === 'object'
            ? (params.arguments as Record<string, unknown>)
            : {}
        return { ...base, result: await callTool(name, args) }
      }
      return {
        ...base,
        error: { code: -32601, message: `Method not found: ${message.method}` },
      }
    },
  }
}
