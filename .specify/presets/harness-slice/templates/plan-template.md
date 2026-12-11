# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Spec**: [link]

## Summary

[One paragraph: the slice and the approach]

## Codebase analysis

What this slice touches today (from this repository, not from memory):

| Concern | Existing code | Exemplar to mirror (`docs/ARCHITECTURE.md`) |
| ------- | ------------- | ------------------------------------------- |

## Examples to mirror

| Concern | Mirror this | Source (this repo Exemplar / the reference) | Adapted how (stack, names) |
| ------- | ----------- | ------------------------------------------- | -------------------------- |

## Domain model

| Bounded context | Aggregate (root) | Invariants its verbs enforce | Value objects | Domain events | New glossary terms |
| --------------- | ---------------- | ---------------------------- | ------------- | ------------- | ------------------ |

## Modules touched

| Module | Change | Dependency direction respected? |
| ------ | ------ | ------------------------------- |

## Per-acceptance-criterion test strategy

| AC  | Test name | Test file | Kind (unit / integration / e2e) | Test to mirror | Expected Red |
| --- | --------- | --------- | ------------------------------- | -------------- | ------------ |

New implementation files and the test that proves each (a file the reference proves through a larger test names that test):

| Implementation file | Proved by |
| ------------------- | --------- |

## External systems and mocks

| System | Client | Stand-in (handlers, mock server) | Env var |
| ------ | ------ | -------------------------------- | ------- |

## UI (from the shared components only)

| Screen | Components | Missing in catalog? (added there first, with its story) |
| ------ | ---------- | ------------------------------------------------------- |

## Docs and models

- Feature map rows: [IDs]
- Statecharts: [files]
- TLA+ / Lean: [specs or "none", with reason]

## Human gates touched

- [pattern] → [why] → needs Operator check

## Assumptions (link to open questions)

- [Q-ID] …
