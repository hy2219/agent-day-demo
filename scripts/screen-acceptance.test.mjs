import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { cp, mkdir, mkdtemp, rm, stat, symlink } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'

const root = process.cwd()
const appRoot = join(root, 'app')
const nextCommand = join(appRoot, 'node_modules', '.bin', 'next')
const tsxCommand = join(appRoot, 'node_modules', '.bin', 'tsx')

const acquireStandInLock = async () => {
  const scratchRoot = join(root, '.scratch')
  const lockRoot = join(scratchRoot, 'screen-acceptance-standin.lock')
  await mkdir(scratchRoot, { recursive: true })
  const deadline = Date.now() + 45_000
  while (Date.now() < deadline) {
    try {
      await mkdir(lockRoot)
      return lockRoot
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error
      const lock = await stat(lockRoot)
      if (Date.now() - lock.mtimeMs > 60_000) {
        await rm(lockRoot, { force: true, recursive: true })
        continue
      }
      await delay(100)
    }
  }
  throw new Error('timed out waiting for the screen acceptance stand-in lock')
}

const createRuntime = async () => {
  const scratchRoot = join(root, '.scratch')
  await mkdir(scratchRoot, { recursive: true })
  const runtimeRoot = await mkdtemp(join(scratchRoot, 'screen-acceptance-'))
  await Promise.all([
    cp(join(appRoot, 'src'), join(runtimeRoot, 'src'), { recursive: true }),
    cp(join(appRoot, 'package.json'), join(runtimeRoot, 'package.json')),
    cp(join(appRoot, 'tsconfig.json'), join(runtimeRoot, 'tsconfig.json')),
    cp(join(appRoot, 'next.config.mjs'), join(runtimeRoot, 'next.config.mjs')),
    mkdir(join(runtimeRoot, '.tmp')),
  ])
  await symlink(join(appRoot, 'node_modules'), join(runtimeRoot, 'node_modules'))
  return runtimeRoot
}

const reserveLoopbackPort = async () => {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.notEqual(address, null)
  assert.notEqual(typeof address, 'string')
  const port = address.port
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
  return port
}

const assertLoopbackPortIsFree = async (port) => {
  const server = createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolve)
  })
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

const start = (command, args, cwd, env) => {
  const child = spawn(command, args, {
    cwd,
    detached: true,
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: '1',
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout.on('data', (chunk) => {
    output = `${output}${chunk}`.slice(-12_000)
  })
  child.stderr.on('data', (chunk) => {
    output = `${output}${chunk}`.slice(-12_000)
  })
  return { child, output: () => output }
}

const stop = async ({ child }) => {
  if (child.exitCode !== null || child.signalCode !== null) return
  const exited = once(child, 'exit').then(() => true)
  try {
    process.kill(-child.pid, 'SIGTERM')
  } catch (error) {
    if (error?.code === 'ESRCH') return
    throw error
  }
  if (await Promise.race([exited, delay(5_000, false)])) return
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch (error) {
    if (error?.code === 'ESRCH') return
    throw error
  }
  await exited
}

const request = async (url, method = 'GET') => {
  const response = await fetch(url, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(1_000),
  })
  return {
    body: await response.text(),
    contentType: response.headers.get('content-type'),
    status: response.status,
  }
}

const waitForResponse = async (url, processHandle) => {
  const deadline = Date.now() + 30_000
  let lastError
  while (Date.now() < deadline) {
    if (
      processHandle.child?.exitCode != null ||
      processHandle.child?.signalCode != null
    ) {
      throw new Error(`process exited before becoming ready\n${processHandle.output()}`)
    }
    try {
      return await request(url)
    } catch (error) {
      lastError = error
      await delay(100)
    }
  }
  throw new Error(
    `readiness timed out: ${lastError?.message ?? 'no response'}\n${processHandle.output?.() ?? ''}`,
  )
}

test(
  'SKEL-01 renders the response through the running screen',
  { timeout: 45_000 },
  async () => {
    let runtimeRoot
    let standIn
    let screen
    let standInLock

    try {
      standInLock = await acquireStandInLock()
      runtimeRoot = await createRuntime()
      const standInPort = 3101
      const standInUrl = `http://127.0.0.1:${standInPort}`
      await assertLoopbackPortIsFree(standInPort)
      standIn = start(tsxCommand, ['mock-server.ts'], appRoot, {
        STANDIN_API_URL: standInUrl,
        TMPDIR: join(runtimeRoot, '.tmp'),
      })

      const connection = await waitForResponse(
        `${standInUrl}/connection`,
        standIn,
      )
      assert.equal(connection.status, 200, standIn.output())
      assert.match(connection.contentType ?? '', /^application\/json/)
      assert.deepEqual(JSON.parse(connection.body), { message: '시험용 응답입니다.' })

      const screenPort = await reserveLoopbackPort()
      screen = start(
        nextCommand,
        ['dev', '--hostname', '127.0.0.1', '--port', String(screenPort)],
        runtimeRoot,
        {
          STANDIN_API_URL: standInUrl,
          TMPDIR: join(runtimeRoot, '.tmp'),
        },
      )
      const response = await waitForResponse(
        `http://127.0.0.1:${screenPort}/`,
        screen,
      )

      assert.equal(response.status, 200, screen.output())
      assert.match(response.body, /시험용 연결 확인/)
      assert.match(response.body, /시험용 응답입니다\./)
      assert.doesNotMatch(response.body, /127\.0\.0\.1|3101|STANDIN_API_URL/)
    } finally {
      const processResults = await Promise.allSettled([
        screen && stop(screen),
        standIn && stop(standIn),
      ])
      const pathResults = await Promise.allSettled([
        runtimeRoot && rm(runtimeRoot, { force: true, recursive: true }),
        standInLock && rm(standInLock, { force: true, recursive: true }),
      ])
      const failures = [...processResults, ...pathResults]
        .filter((result) => result.status === 'rejected')
        .map((result) => result.reason)
      if (failures.length > 0) throw new AggregateError(failures)
    }
  },
)
