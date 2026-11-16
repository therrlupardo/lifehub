# database

This library was generated with [Nx](https://nx.dev).

## Building

Run `nx build database` to build the library.

## Running unit tests

Run `nx test database` to execute the unit tests via [Jest](https://jestjs.io).

## Granica własności (per-user vs global)

Reguła: definicje/treść autorska są **globalne** (bez `userId`), a zdarzenia/pomiary/cele
są **per-user** (`userId` NOT NULL, wskazujące `User.id`).

**Globalne** (bez `userId`): `GradeScale`, `Exercise`, `Routine`/`RoutineItem`, `Book`,
`Recipe`, produkty OFF.

**Per-user** (`userId` NOT NULL): `Goal`, `ClimbingSession`/`SessionEntry`/`CompetitionEntry`,
sesja rozciągania, `Reading`, `DiaryEntry`, `BodyMeasurement`, `Activity`, `NotificationRule`,
`manual_entries`.

Wzorzec repo: repozytoria modeli per-user filtrują zawsze `where: { userId }`, a `userId`
pochodzi z `@CurrentUser()` (`apps/api/src/app/auth/current-user.decorator.ts`), nigdy z
ciała żądania ani query params.
