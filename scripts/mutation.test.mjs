import assert from 'node:assert/strict'
import { it } from 'node:test'
import { readSettings, run, selectTargets } from './mutation.mjs'

const fakeSystem = ({ files = {}, git = {}, failing = [] } = {}) => {
  const calls = []
  const logs = []
  const written = {}
  return {
    calls,
    logs,
    written,
    exec: (command, args, cwd) => {
      calls.push([command, ...args, `@${cwd}`].join(' '))
      return failing.some((pattern) => pattern.test(`${command} ${args.join(' ')}`)) ? 1 : 0
    },
    gitLines: (args) => git[args.join(' ')] ?? [],
    gitSucceeds: (args) =>
      args.join(' ') === 'rev-parse --verify --quiet origin/main^{commit}' ||
      args.join(' ') === 'rev-parse --verify --quiet main^{commit}',
    exists: (path) => path in files || path in written,
    read: (path) => written[path] ?? files[path] ?? '',
    write: (path, text) => {
      written[path] = text
    },
    log: (text) => logs.push(text),
  }
}

it('reads mutation settings, selects changed targets, and passes when no mutation-tested source changed or score meets threshold', () => {
  const config =
    'mutation:\n  mode: changed # off | changed | full\n  threshold: 75\n\ncompanions:\n  x: y\n'
  const paths = [
    'app/src/lib/authorization.ts',
    'app/src/hooks/__tests__/use-disclosure.test.ts',
    'app/src/testing/test-utils.tsx',
    'app/src/components/ui/button.stories.tsx',
    'app/vitest.config.ts',
    'scripts/mutation.mjs',
  ]
  const exists = (path) => path === 'app/src/hooks/use-disclosure.ts'
  const isTestSupport = (path) => path.startsWith('app/src/testing/')

  const settings = readSettings(config)
  const targets = selectTargets(paths, exists, isTestSupport)
  const noTargets = fakeSystem({
    files: { '.harness/config.yml': config },
    git: {
      'merge-base origin/main HEAD': ['b45e'],
      'diff --name-only --diff-filter=AMR b45e': ['README.md'],
    },
  })
  const passing = fakeSystem({
    files: {
      '.harness/config.yml': config,
      'app/stryker.config.json': JSON.stringify({ mutate: ['src/**/*.ts', '!src/testing/**'] }),
      'app/reports/mutation-changed/mutation.json': JSON.stringify({
        files: {
          'src/lib/authorization.ts': {
            mutants: [{ status: 'Killed' }, { status: 'Killed' }, { status: 'Killed' }, { status: 'Survived' }],
          },
        },
      }),
    },
    git: {
      'merge-base origin/main HEAD': ['b45e'],
      'diff --name-only --diff-filter=AMR b45e': ['app/src/lib/authorization.ts'],
    },
  })

  assert.deepEqual(settings, { mode: 'changed', threshold: 75 })
  assert.deepEqual(targets.get('app'), ['src/lib/authorization.ts', 'src/hooks/use-disclosure.ts'])
  assert.equal(run([], {}, noTargets), 0)
  assert.deepEqual(noTargets.calls, [])
  assert.equal(run([], {}, passing), 0)
  assert.match(passing.logs[0], /^✓ app: 75% \(3\/4 mutants killed, threshold 75%\)$/)
  assert.deepEqual(JSON.parse(passing.written['app/reports/stryker.changed.json']).mutate, [
    'src/lib/authorization.ts',
    '!src/testing/**',
  ])
})

it('rejects unknown mutation mode, missing target config, or below-threshold mutation score', () => {
  const config =
    'mutation:\n  mode: changed\n  threshold: 75\n\ncompanions:\n  x: y\n'
  const missingConfig = fakeSystem({
    files: { '.harness/config.yml': config },
    git: {
      'merge-base origin/main HEAD': ['b45e'],
      'diff --name-only --diff-filter=AMR b45e': ['app/src/lib/authorization.ts'],
    },
  })
  const belowThreshold = fakeSystem({
    files: {
      '.harness/config.yml': config,
      'app/stryker.config.json': '{"mutate":["src/**/*.ts"]}',
      'app/reports/mutation-changed/mutation.json': JSON.stringify({
        files: {
          'src/lib/authorization.ts': {
            mutants: [{ status: 'Killed' }, { status: 'Survived' }, { status: 'Survived' }],
          },
        },
      }),
    },
    git: {
      'merge-base origin/main HEAD': ['b45e'],
      'diff --name-only --diff-filter=AMR b45e': ['app/src/lib/authorization.ts'],
    },
  })
  const failedStryker = fakeSystem({
    files: {
      '.harness/config.yml': config,
      'app/stryker.config.json': '{"mutate":["src/**/*.ts"]}',
    },
    git: {
      'merge-base origin/main HEAD': ['b45e'],
      'diff --name-only --diff-filter=AMR b45e': ['app/src/lib/authorization.ts'],
    },
    failing: [/stryker run reports\/stryker\.changed\.json$/],
  })
  let missingConfigError

  try {
    run([], {}, missingConfig)
  } catch (error) {
    missingConfigError = error.message
  }

  assert.throws(() => readSettings(config, { HARNESS_MUTATION: 'sometimes' }), /must be one of off, changed, full/)
  assert.equal(missingConfigError, 'app/stryker.config.json: configuration is missing')
  assert.throws(() => run([], {}, failedStryker), /stryker run reports\/stryker\.changed\.json failed in app/)

  assert.equal(run([], {}, belowThreshold), 1)
  assert.match(belowThreshold.logs[0], /^✗ app: 33% \(1\/3 mutants killed, threshold 75%\)$/)
})
