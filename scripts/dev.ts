import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

type Surface = {
  label: string
  about: string
  port: number
  source: string
  url: string
  pattern: string
  command: string[]
}

const surfaces: Record<string, Surface> = {
  api: {
    label: 'api',
    about: 'Hono API',
    port: 8787,
    source: 'apps/api/src/index.ts',
    url: 'http://127.0.0.1:8787',
    pattern: 'apps/api',
    command: [
      'bun',
      '--env-file=.env',
      '--env-file=.env.local',
      '--watch',
      'apps/api/src/index.ts',
    ],
  },
  web: {
    label: 'next-web',
    about: 'Next.js workbench',
    port: 3000,
    source: 'apps/web/app/page.tsx',
    url: 'http://127.0.0.1:3000',
    pattern: 'apps/web',
    command: ['sh', '-c', 'pnpm -C apps/web dev'],
  },
  app: {
    label: 'expo-app',
    about: 'Expo app (native + web)',
    port: 8082,
    source: 'apps/app/app/index.tsx',
    url: 'http://localhost:8082',
    pattern: 'apps/app',
    command: ['sh', '-c', 'pnpm -C apps/app start --lan --port 8082'],
  },
}

const names = process.argv.slice(2)
if (names.length === 0) names.push(...Object.keys(surfaces))

for (const name of names) {
  if (!(name in surfaces)) {
    console.error(
      `dev: unknown surface '${name}'; expected ${Object.keys(surfaces).join(', ')}`,
    )
    process.exit(2)
  }
}

console.log(
  `dev: starting ${names.map((name) => surfaces[name]!.label).join(', ')}`,
)
for (const name of names) {
  const surface = surfaces[name]!
  const mark = `dev [${surface.label}]`.padEnd(16)
  console.log(`${mark} ${surface.about}`)
  console.log(`${mark} source  ${surface.source}`)
  console.log(`${mark} url     ${surface.url} (port ${surface.port})`)
  console.log(`${mark} run     ${surface.command.join(' ')}`)
}
console.log('dev: Ctrl-C stops every surface')

const children: ChildProcess[] = []
let stopping = false
let forceKill: NodeJS.Timeout | undefined

function killAll(signal: NodeJS.Signals): void {
  for (const child of children) {
    if (child.pid === undefined) continue
    try {
      process.kill(-child.pid, signal)
    } catch {
      child.kill(signal)
    }
  }
}

function stop(signal: NodeJS.Signals): void {
  if (stopping) return
  stopping = true
  console.log(
    `dev: stopping ${names.map((name) => surfaces[name]!.label).join(', ')} (${signal})`,
  )
  killAll(signal)
  forceKill = setTimeout(() => {
    killAll('SIGKILL')
    process.exit(process.exitCode ?? 0)
  }, 1000)
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => stop(signal))
}

for (const name of names) {
  const surface = surfaces[name]!
  const freed = spawnSync(
    'sh',
    ['scripts/free-port.sh', String(surface.port), surface.pattern],
    {
      cwd: root,
      stdio: 'inherit',
    },
  )
  if (freed.status !== 0) process.exit(freed.status ?? 1)

  let child: ChildProcess
  try {
    child = spawn(surface.command[0]!, surface.command.slice(1), {
      cwd: root,
      detached: true,
      stdio: 'inherit',
    })
  } catch (error) {
    console.error(`dev: ${name} failed to start: ${error}`)
    process.exitCode = 1
    stop('SIGTERM')
    continue
  }
  children.push(child)
  child.on('error', (error) => {
    console.error(`dev: ${name} failed to start: ${error.message}`)
    process.exitCode = 1
    stop('SIGTERM')
  })
  child.on('exit', () => {
    if (stopping) {
      if (
        forceKill &&
        children.every((item) => item.exitCode !== null || item.signalCode !== null)
      ) {
        clearTimeout(forceKill)
        process.exit(process.exitCode ?? 0)
      }
    } else {
      process.exitCode = 1
      stop('SIGTERM')
    }
  })
}
