<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

# Project coding conventions

These rules come from repeated code-review feedback. Follow them in every change and
subagent task — they exist so the same comments (and the same red pipeline) don't recur.

## Definition of done — formatting is not optional

The `quality-gate` CI job runs `pnpm nx format:check`. It has failed repeatedly because
changes were pushed unformatted.

- Before committing/pushing ANY change, run `pnpm nx format:write`, then confirm
  `pnpm nx format:check --base=origin/main` passes. Treat this as part of "done", exactly
  like lint and tests. Running `nx lint` is NOT enough — lint and format are separate gates.
- The full local gate before pushing: `format:write` → `format:check` → `lint` → `test`
  → `build` for every affected project. Do not hand back or push red.

## TypeScript / general

- **No gratuitous `export`.** Do not export a function/const that is used only within its
  own file. If it's a helper of a class/component, make it a private member; otherwise a
  module-local (non-exported) function. Export only what another file genuinely consumes.
- **No abbreviations in names.** Identifiers must be descriptive (`formatClock`, not `fmt`).
- **Don't duplicate — extract.** Recurring logic (formatting, validation, etc.) belongs in
  one shared util or Angular pipe reused across call sites, not copy-pasted. Before writing
  a helper, grep for an existing one and lift it to a shared location if it's duplicated.
- **No silent failures.** Never swallow an error or silently degrade a feature. At minimum
  leave a `console.debug`/`console.warn` (or a `Logger`) explaining what happened.
- **Switch over if-chains** when branching on a discriminant / `type` field.
- **Group code with `// region <name>` … `// endregion`** (WebStorm-foldable) rather than
  ad-hoc section comments.

## Angular (web)

- **Prefer reactive state.** Use `signal()` / `computed()` for component state that feeds the
  template, instead of plain fields and derived getters/methods — better change detection and
  zoneless behaviour. Keep only genuinely constant values as plain `readonly`.
- **Icons come from the adopted set.** Use PrimeIcons (`pi pi-*`) or the `lh-icon` game-icons
  component (`apps/web/src/app/shared/icon/icon.ts`). Never inline raw `<svg>` in templates.
- **Styles are theme-dependent.** Colours must derive from the app theme tokens / CSS custom
  properties (light/dark aware, see `apps/web/src/app/theme.ts`), never hard-coded hex that
  diverges from the theme.

## Backend / data

- **Seed and reference content lives in DB migrations**, not in TypeScript boot code. Author
  fixed reference data (exercise libraries, default routines, lookup rows) as Prisma
  migrations with deterministic ids.
