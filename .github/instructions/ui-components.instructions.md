---
applyTo: "ui/**,app/src/**/*.tsx,app/tailwind.config.cjs"
---

# Shared UI component library (`ui/`, Radix, Tailwind, Storybook)

Practice: `ui-components` (skill `reference`).

- Every visual building block lives in the workspace package `ui/` (`@repo/ui`), never in the app. A component is a folder `ui/src/components/<name>/`: `<name>.tsx`, `<name>.stories.tsx` and an `index.ts` that re-exports it; behaviour gets a test in `__tests__/` (`ui/src/components/input/`). `yarn generate` in `ui/` scaffolds the folder from `ui/generators/component/`.
- Primitives (`button`, `input`, `textarea`, `spinner`, …) know nothing of forms or data; composites build on them (`form/input.tsx` is `InputField`: `FieldWrapper` + `Input` + the form registration).
- Design tokens are the CSS variables and theme in `ui/tailwind-preset.cjs`; `ui/src/foundations/tokens.stories.tsx` shows them. Components use token classes (`bg-primary`, `text-muted-foreground`, `border-input`), never raw palette colours. The app's Tailwind config uses the preset and scans `ui/src`.
- Build on the Radix primitive when one exists, merge classes with `cn` (`ui/src/utils/cn.ts`) and express variants with `cva` (`ui/src/components/button/button.tsx`). Forward `ref` and the element's own props.
- Inside `ui/` files import each other by relative path; the package imports nothing from `app/` and no `@/` alias (ESLint).
- The app imports a component from `@repo/ui/<name>` (`@repo/ui/button`, `@repo/ui/form`), helpers from `@repo/ui/cn` and `@repo/ui/use-disclosure`. A screen or feature never writes its own control: a missing one is added to `ui/` with its story first.
- `just storybook` shows the catalog; `just build-storybook` proves every story renders.
