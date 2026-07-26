# CONTEXT — lifehub

Dokument kontekstu projektu: reguły i decyzje, które muszą przetrwać między sesjami.

## Quality gate — przed każdym oddaniem kodu

Przed **każdym** oddaniem kodu (commit na oddawany branch, push, utworzenie/aktualizacja PR, przekazanie pracy dalej) należy lokalnie przepuścić **cały** quality gate z CI/CD i **bez jego przejścia nigdy nie oddawać kodu dalej**. Gate musi przejść na **całym projekcie** (`--all`), nie tylko na `affected`.

Kolejno:

1. `pnpm nx run-many -t lint test build typecheck --all`
2. `pnpm nx format:check --all` — jeśli zgłasza pliki: `pnpm nx format:write`, a potem ponownie `pnpm nx format:check --all`

Wszystko musi być zielone. Źródło prawdy to `.github/workflows/ci.yml` (job `quality-gate`) — jeśli gate w CI się zmieni, ta lista idzie za nim.
