import assert from 'node:assert/strict'
import { chmod, copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { afterEach, it } from 'node:test'

const workspaces = []

const workspace = async () => {
  const root = await mkdtemp(join(tmpdir(), 'capa-foundation-'))
  workspaces.push(root)
  await mkdir(join(root, '.harness/bin'), { recursive: true })
  await mkdir(join(root, 'bin'), { recursive: true })
  await mkdir(join(root, 'scripts/agent-hooks'), { recursive: true })
  await copyFile('justfile', join(root, 'justfile'))
  await writeFile(
    join(root, '.harness/bin/code-rules.mjs'),
    "process.stdout.write('code-rules ran\\n')\n",
  )
  await writeFile(
    join(root, 'scripts/agent-hooks/quick-check.sh'),
    "#!/usr/bin/env bash\nset -euo pipefail\nnode .harness/bin/code-rules.mjs\nprintf 'quick-check ran\\n'\n",
  )
  await chmod(join(root, 'scripts/agent-hooks/quick-check.sh'), 0o755)
  await writeFile(join(root, 'bin/yarn'), '#!/usr/bin/env bash\nexit 0\n')
  await chmod(join(root, 'bin/yarn'), 0o755)
  await writeFile(
    join(root, 'scripts/existing.test.mjs'),
    "import { it } from 'node:test'\n\nit('runs the existing script check', () => {})\n",
  )
  return root
}

const runJust = (cwd, ...args) => {
  const env = { ...process.env, PATH: `${join(cwd, 'bin')}:${process.env.PATH}` }
  delete env.NODE_TEST_CONTEXT
  return spawnSync('just', args, {
    cwd,
    encoding: 'utf8',
    env,
  })
}

afterEach(async () => {
  const { rm } = await import('node:fs/promises')
  await Promise.all(workspaces.splice(0).map((path) => rm(path, { force: true, recursive: true })))
})

it('declares the configured commands, runs existing checks, and reports absent app instead of falsely accepting it', async () => {
  const root = await workspace()

  const listed = runJust(root, '--list')
  const quickCheck = runJust(root, 'quick-check')
  const acceptance = runJust(root, 'accept')
  const upWithoutApp = runJust(root, 'up')
  const output = `${quickCheck.stdout}${quickCheck.stderr}${acceptance.stdout}${acceptance.stderr}${upWithoutApp.stdout}${upWithoutApp.stderr}`

  assert.equal(listed.status, 0)
  for (const recipe of [
    'up',
    'lint',
    'quick-check',
    'format',
    'test',
    'accept',
    'mutation-changed',
    'secrets',
    'demo',
    'test-one',
  ]) {
    assert.match(listed.stdout, new RegExp(`^\\s*${recipe}(?:\\s|$)`, 'm'))
  }
  assert.equal(quickCheck.status, 0)
  assert.equal(acceptance.status, 0)
  assert.equal(upWithoutApp.status, 0)
  assert.match(output, /code-rules ran/)
  assert.match(output, /quick-check ran/)
  assert.match(output, /runs the existing script check/)
  assert.match(output, /app\/: absent; screen and browser acceptance is pending, not passed/)
  assert.match(output, /app\/: absent; no local stand-in is configured/)
})

it('fails with a configuration error when app or acceptance targets are incomplete instead of skipping', async () => {
  const missingPackage = await workspace()
  await mkdir(join(missingPackage, 'app'))
  const missingScripts = await workspace()
  await mkdir(join(missingScripts, 'app'))
  await writeFile(join(missingScripts, 'app/package.json'), JSON.stringify({ scripts: {} }))
  await writeFile(join(missingScripts, 'app/yarn.lock'), '')
  const missingTypeScript = await workspace()
  await mkdir(join(missingTypeScript, 'app'))
  await writeFile(
    join(missingTypeScript, 'app/package.json'),
    JSON.stringify({ scripts: { lint: 'node -e ""' } }),
  )
  await writeFile(join(missingTypeScript, 'app/yarn.lock'), '')
  const missingLockfile = await workspace()
  await mkdir(join(missingLockfile, 'app'))
  await writeFile(
    join(missingLockfile, 'app/package.json'),
    JSON.stringify({ scripts: { lint: 'node -e ""', 'check-types': 'node -e ""' } }),
  )
  const missingAcceptance = await workspace()
  await mkdir(join(missingAcceptance, 'app'))
  await writeFile(
    join(missingAcceptance, 'app/package.json'),
    JSON.stringify({ scripts: { lint: 'node -e ""', 'check-types': 'node -e ""' } }),
  )
  await writeFile(join(missingAcceptance, 'app/yarn.lock'), '')
  const missingBrowserTest = await workspace()
  await mkdir(join(missingBrowserTest, 'app'))
  await writeFile(
    join(missingBrowserTest, 'app/package.json'),
    JSON.stringify({ scripts: { lint: 'node -e ""', 'check-types': 'node -e ""' } }),
  )
  await writeFile(join(missingBrowserTest, 'app/yarn.lock'), '')
  await writeFile(join(missingBrowserTest, 'app/playwright.config.ts'), '')
  const failingLint = await workspace()
  await mkdir(join(failingLint, 'app'))
  await writeFile(
    join(failingLint, 'app/package.json'),
    JSON.stringify({
      scripts: {
        lint: 'node -e ""',
        'check-types': 'node -e ""',
      },
    }),
  )
  await writeFile(
    join(failingLint, 'bin/yarn'),
    '#!/usr/bin/env bash\nprintf "%s\\n" "$*" >> yarn.calls\nif [[ "$*" == *"--silent lint" ]]; then exit 1; fi\nexit 0\n',
  )
  await chmod(join(failingLint, 'bin/yarn'), 0o755)

  const results = {
    up: runJust(missingPackage, 'up'),
    lintWithoutPackage: runJust(missingPackage, 'lint'),
    lintWithoutScript: runJust(missingScripts, 'lint'),
    testWithoutScript: runJust(missingScripts, 'test-app'),
    lintWithoutTypes: runJust(missingTypeScript, 'lint'),
    installWithoutLockfile: runJust(missingLockfile, 'install'),
    acceptanceWithoutTarget: runJust(missingAcceptance, 'accept'),
    acceptanceWithoutBrowserTest: runJust(missingBrowserTest, 'accept'),
    lintStopsAfterFailure: runJust(failingLint, 'lint'),
  }

  for (const result of Object.values(results)) assert.equal(result.status, 1)
  assert.match(results.up.stderr, /app\/package\.json: configuration is missing/)
  assert.match(results.lintWithoutPackage.stderr, /app\/package\.json: configuration is missing/)
  assert.match(results.lintWithoutScript.stderr, /app\/package\.json: lint script is missing/)
  assert.match(results.testWithoutScript.stderr, /app\/package\.json: test script is missing/)
  assert.match(results.lintWithoutTypes.stderr, /app\/package\.json: check-types script is missing/)
  assert.match(results.installWithoutLockfile.stderr, /^yarn\.lock: configuration is missing/m)
  assert.match(
    results.acceptanceWithoutTarget.stderr,
    /scripts\/screen-acceptance\.test\.mjs: acceptance test is missing/,
  )
  assert.match(
    results.acceptanceWithoutBrowserTest.stderr,
    /app\/e2e\/tests\/smoke\.spec\.ts: acceptance test is missing/,
  )
  const calls = await readFile(join(failingLint, 'yarn.calls'), 'utf8')
  assert.match(calls, /--silent lint/)
  assert.doesNotMatch(calls, /--silent check-types/)
})
