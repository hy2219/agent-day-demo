# 테스트 작업: 공통 실행 준비

### AC-1

- [ ] T001 Guard: `declares the configured commands, runs existing checks, and reports absent app instead of falsely accepting it` in `scripts/foundation.test.mjs` (needs: `justfile`, `.gitignore`, `.github/workflows/ci.yml`, `package.json`, `yarn.lock`; mirrors: `.harness/reference/justfile`, `.harness/reference/.github/workflows/ci.yml`, `.harness/reference/scripts/mutation.test.mjs`)
- [ ] T002 Red: `reads mutation settings, selects changed targets, and passes when no mutation-tested source changed or score meets threshold` in `scripts/mutation.test.mjs` (needs: `package.json`, `yarn.lock`; mirrors: `.harness/reference/scripts/mutation.test.mjs`)

### AC-2

- [ ] T003 Guard: `fails with a configuration error when app or acceptance targets are incomplete instead of skipping` in `scripts/foundation.test.mjs` (mirrors: `.harness/reference/justfile`, `.harness/reference/scripts/mutation.test.mjs`)
- [ ] T004 Red: `rejects unknown mutation mode, missing target config, or below-threshold mutation score` in `scripts/mutation.test.mjs` (mirrors: `.harness/reference/scripts/mutation.test.mjs`)

