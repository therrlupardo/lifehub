# Kręgosłup celów — model i silnik postępu (gh #9) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zbudować kręgosłup celów — model `Goal` + `ManualEntry`, czysty silnik liczący postęp (CUMULATIVE/THRESHOLD, GTE/LTE, target liczbowy albo formuła kalendarzowa, tempo na żywo), rejestr strategii `ContributionSource` z wbudowaną strategią `manual`, oraz API zwracające stan celu. Bez UI.

**Architecture:** Trzy warstwy zgodnie z monorepo Nx. (1) **`libs/domain`** — czysty, bezstanowy silnik nad `Contribution[]`; framework-free, testowany vitest. (2) **`libs/database`** — modele Prisma `Goal`/`ManualEntry` + migracja. (3) **`apps/api`** — moduł NestJS: interfejs `ContributionSource` + rejestr, strategia `manual` czytająca tabelę `ManualEntry`, `GoalsService` (rozwiązuje target, zbiera wkłady, woła silnik), kontroler z endpointami scoped przez `@CurrentUser()`. Postęp liczony **na żywo, zero materializacji**. Strumień wkładów jest interfejsem, nie tabelą — strategie czytają tabele modułów wprost.

**Tech Stack:** TypeScript, Nx, NestJS 11, Prisma 7 (PostgreSQL, adapter-pg), vitest (libs), jest (apps/api).

## Global Constraints

- **Język:** cały kod po angielsku — komentarze (tylko kluczowe), nazwy testów, komunikaty błędów, logi, identyfikatory. Dokumentacja i rozmowa po polsku. (Uwaga: przykłady kodu poniżej w tym planie mają jeszcze polskie komentarze/komunikaty — w implementacji tłumaczone na angielski.)
- **Własność (ADR 0001 / #34):** `Goal` i `ManualEntry` niosą `userId` **NOT NULL** od pierwszego wiersza. Każdy odczyt/zapis per-user jest scoped `where: { userId }` — `userId` **zawsze** z `@CurrentUser()`, nigdy z body/query.
- **Jeden cel = dokładnie jedno źródło** (`sourceKey` + `params`). Bez mieszania strategii.
- **Dokładnie dwa kształty:** `CUMULATIVE` (suma wkładów vs target) i `THRESHOLD` (pojedynczy wkład vs target). Kierunek: `comparator` GTE/LTE.
- **Okres = rok kalendarzowy, narastająco.** Wkłady liczą się po **dacie zdarzenia** (`eventDate`). Koniec roku = zamrożenie (brak rolloveru). Retroaktywność (późny wpis z datą w roku zmienia wynik) to cecha.
- **Target:** liczba (`FIXED`) **albo** formuła kalendarzowa (`CALENDAR`: `factor × qualifyingDays(rok)`, dni kwalifikowane dostarcza strategia źródła).
- **Tempo tylko dla CUMULATIVE:** `expected = target × dni_upłynęło / dni_całość`; `delta = current_do_dnia − expected`.
- **Wszystko na żywo, zero materializacji** (żadnych snapshotów jako zapisu historii).
- **Bez UI** — to osobne zadanie.
- **Testy:** `libs/domain` przez `pnpm nx test domain` (vitest, `globals: true` — `describe/it/expect` globalne, mocki `vi.fn()`). `apps/api` przez `pnpm nx test api` (jest — mocki `jest.fn()`).
- **Prisma:** typy i `PrismaService` importowane z `@lifehub/database`. Modele generowane do `libs/database/src/generated/prisma`.

---

## File Structure

**`libs/domain`** (czysty silnik):
- Create `libs/domain/src/lib/goals/types.ts` — typy: `GoalShape`, `Comparator`, `Contribution`, `GoalStateInput`, `Pace`, `GoalState`.
- Create `libs/domain/src/lib/goals/engine.ts` — `computeGoalState`, `daysInYear`, `dayOfYear`.
- Create `libs/domain/src/lib/goals/engine.spec.ts` — testy 7 przypadków kontraktu.
- Modify `libs/domain/src/index.ts` — eksport `./lib/goals/types` i `./lib/goals/engine`.
- Delete (na końcu) `libs/domain/src/lib/goals-engine.prototype.ts` i `libs/domain/src/lib/NOTES-goals-engine.md` — prototyp wchłonięty.

**`libs/database`** (persystencja):
- Modify `libs/database/prisma/schema.prisma` — modele `Goal`, `ManualEntry`, enumy `GoalShape`, `Comparator`, `TargetKind`; back-relacje na `User`.
- Create `libs/database/prisma/migrations/<timestamp>_add_goals/migration.sql` — generowana przez `prisma migrate dev`.

**`apps/api`** (moduł NestJS `goals`):
- Create `apps/api/src/app/goals/contribution-source.ts` — interfejs `ContributionSource`, `ContributionContext`, token `CONTRIBUTION_SOURCES`.
- Create `apps/api/src/app/goals/contribution-source.registry.ts` (+ `.spec.ts`) — `ContributionSourceRegistry`.
- Create `apps/api/src/app/goals/sources/manual.source.ts` (+ `.spec.ts`) — strategia `manual` (odczyt `ManualEntry`).
- Create `apps/api/src/app/goals/manual-entry.service.ts` (+ `.spec.ts`) — zapis `ManualEntry`.
- Create `apps/api/src/app/goals/goals.service.ts` (+ `.spec.ts`) — rozwiązanie targetu + `getState` + `list`.
- Create `apps/api/src/app/goals/goals.dto.ts` — kształty żądań (plain interfaces + walidatory).
- Create `apps/api/src/app/goals/goals.controller.ts` (+ `.spec.ts`) — endpointy.
- Create `apps/api/src/app/goals/goals.module.ts` — spina moduł.
- Modify `apps/api/src/app/app.module.ts` — import `GoalsModule`.

---

## Task 1: Czysty silnik postępu w `libs/domain`

Silnik jest bezstanowy i framework-free: dostaje **już rozwiązany** target (liczbę) i listę wkładów, zwraca stan. Rozwiązywanie `CALENDAR → liczba` należy do warstwy Nest (Task 5), bo wymaga strategii — silnik zostaje czysty.

**Files:**
- Create: `libs/domain/src/lib/goals/types.ts`
- Create: `libs/domain/src/lib/goals/engine.ts`
- Test: `libs/domain/src/lib/goals/engine.spec.ts`
- Modify: `libs/domain/src/index.ts`

**Interfaces:**
- Consumes: nic (czysty TS).
- Produces (importowane z `@lifehub/domain`):
  - `type GoalShape = 'CUMULATIVE' | 'THRESHOLD'`
  - `type Comparator = 'GTE' | 'LTE'`
  - `interface Contribution { eventDate: string; value: number; ref: string }`
  - `interface GoalStateInput { shape: GoalShape; comparator: Comparator; target: number; contributions: Contribution[]; year: number; asOf: string }`
  - `interface Pace { asOf: string; currentToDate: number; expected: number; delta: number }`
  - `interface GoalState { target: number; current: number | null; achieved: boolean; pace: Pace | null }`
  - `function computeGoalState(input: GoalStateInput): GoalState`
  - `function daysInYear(year: number): number`
  - `function dayOfYear(iso: string): number`

- [ ] **Step 1: Napisz plik typów**

Create `libs/domain/src/lib/goals/types.ts`:

```typescript
/** Kształt celu — dwa i tylko dwa (ticket 001). */
export type GoalShape = 'CUMULATIVE' | 'THRESHOLD';

/** Kierunek porównania z targetem. */
export type Comparator = 'GTE' | 'LTE';

/**
 * Znormalizowana krotka emitowana przez strategię źródła.
 * `eventDate` to DATA ZDARZENIA (ISO 'YYYY-MM-DD'), nie data wpisu —
 * to ona decyduje, do którego roku wkład należy.
 */
export interface Contribution {
  eventDate: string;
  value: number;
  ref: string;
}

/** Wejście silnika — target jest już rozwiązany do liczby. */
export interface GoalStateInput {
  shape: GoalShape;
  comparator: Comparator;
  target: number;
  contributions: Contribution[];
  year: number;
  asOf: string; // ISO 'YYYY-MM-DD' — "dziś" dla tempa i zamrożenia
}

/** Tempo (tylko CUMULATIVE): stan na dziś vs liniowo oczekiwany. */
export interface Pace {
  asOf: string;
  currentToDate: number;
  expected: number;
  delta: number;
}

/** Wynik liczenia celu. */
export interface GoalState {
  target: number;
  /** CUMULATIVE: suma roczna. THRESHOLD: najlepszy wkład albo `null` (brak danych). */
  current: number | null;
  achieved: boolean;
  /** `null` dla THRESHOLD (tempo nie ma sensu). */
  pace: Pace | null;
}
```

- [ ] **Step 2: Napisz test (czerwony)**

Create `libs/domain/src/lib/goals/engine.spec.ts`:

```typescript
import { computeGoalState, daysInYear, dayOfYear } from './engine';
import type { Contribution } from './types';

const c = (eventDate: string, value: number, ref = 'r'): Contribution => ({
  eventDate,
  value,
  ref,
});

describe('daysInYear / dayOfYear', () => {
  it('rozpoznaje rok przestępny', () => {
    expect(daysInYear(2026)).toBe(365);
    expect(daysInYear(2024)).toBe(366);
  });

  it('liczy dzień roku od 1', () => {
    expect(dayOfYear('2026-01-01')).toBe(1);
    expect(dayOfYear('2026-12-31')).toBe(365);
  });
});

describe('computeGoalState — CUMULATIVE', () => {
  it('sumuje wkłady w roku i porównuje GTE', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 500,
      contributions: [c('2026-01-05', 12), c('2026-02-20', 18)],
      year: 2026,
      asOf: '2026-04-20',
    });
    expect(state.current).toBe(30);
    expect(state.achieved).toBe(false);
    expect(state.target).toBe(500);
  });

  it('osiąga cel gdy suma ≥ target', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 12,
      contributions: Array.from({ length: 12 }, (_, i) => c(`2026-0${(i % 9) + 1}-01`, 1, `b${i}`)),
      year: 2026,
      asOf: '2026-12-31',
    });
    expect(state.current).toBe(12);
    expect(state.achieved).toBe(true);
  });

  it('liczy tempo: expected = target × dni_upłynęło / dni_całość', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 365,
      contributions: [c('2026-01-01', 10)],
      year: 2026,
      asOf: '2026-01-10', // 10. dzień roku → expected = 365 × 10/365 = 10
    });
    expect(state.pace).not.toBeNull();
    expect(state.pace!.expected).toBe(10);
    expect(state.pace!.currentToDate).toBe(10);
    expect(state.pace!.delta).toBe(0);
  });

  it('current_do_dnia bierze tylko wkłady z eventDate ≤ asOf (a current roczny wszystkie)', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 100,
      contributions: [c('2026-03-01', 30), c('2026-09-01', 40)],
      year: 2026,
      asOf: '2026-06-01',
    });
    expect(state.current).toBe(70); // roczny — oba wkłady
    expect(state.pace!.currentToDate).toBe(30); // tylko marzec
  });

  it('zamrożenie: asOf za końcem roku → expected = target', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 500,
      contributions: [c('2026-05-01', 200)],
      year: 2026,
      asOf: '2027-03-15',
    });
    expect(state.pace!.expected).toBe(500);
    expect(state.current).toBe(200);
  });
});

describe('computeGoalState — THRESHOLD', () => {
  it('GTE bierze maksymalny wkład i osiąga cel', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'GTE',
      target: 8,
      contributions: [c('2026-01-10', 6), c('2026-03-15', 8)],
      year: 2026,
      asOf: '2026-04-20',
    });
    expect(state.current).toBe(8);
    expect(state.achieved).toBe(true);
    expect(state.pace).toBeNull();
  });

  it('LTE bierze minimalny wkład (waga ≤ 78)', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'LTE',
      target: 78,
      contributions: [c('2026-01-15', 81), c('2026-04-15', 79)],
      year: 2026,
      asOf: '2026-04-20',
    });
    expect(state.current).toBe(79);
    expect(state.achieved).toBe(false);
  });

  it('brak wkładów → current = null, achieved = false', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'GTE',
      target: 8,
      contributions: [],
      year: 2026,
      asOf: '2026-04-20',
    });
    expect(state.current).toBeNull();
    expect(state.achieved).toBe(false);
  });
});
```

- [ ] **Step 3: Uruchom test — ma się wysypać**

Run: `pnpm nx test domain`
Expected: FAIL — `Cannot find module './engine'` / `computeGoalState is not defined`.

- [ ] **Step 4: Napisz silnik**

Create `libs/domain/src/lib/goals/engine.ts`:

```typescript
import type { Comparator, GoalState, GoalStateInput } from './types';

const isLeap = (y: number): boolean =>
  (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Liczba dni w roku kalendarzowym. */
export function daysInYear(year: number): number {
  return isLeap(year) ? 366 : 365;
}

/** Numer dnia w roku (1 = 1 stycznia), z daty ISO 'YYYY-MM-DD'. */
export function dayOfYear(iso: string): number {
  const d = new Date(iso + 'T00:00:00Z');
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.floor((d.getTime() - start) / 86_400_000) + 1;
}

const inYear = (iso: string, year: number): boolean =>
  Number(iso.slice(0, 4)) === year;

const satisfies = (cmp: Comparator, current: number, target: number): boolean =>
  cmp === 'GTE' ? current >= target : current <= target;

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Liczy stan celu na żywo z listy wkładów. `target` jest już liczbą
 * (rozwiązanie formuły kalendarzowej należy do warstwy wyżej).
 */
export function computeGoalState(input: GoalStateInput): GoalState {
  const { shape, comparator, target, contributions, year, asOf } = input;
  const inRange = contributions.filter((x) => inYear(x.eventDate, year));

  if (shape === 'THRESHOLD') {
    if (inRange.length === 0) {
      return { target, current: null, achieved: false, pace: null };
    }
    const vals = inRange.map((x) => x.value);
    const current = comparator === 'GTE' ? Math.max(...vals) : Math.min(...vals);
    return {
      target,
      current,
      achieved: satisfies(comparator, current, target),
      pace: null,
    };
  }

  // CUMULATIVE — suma roczna + tempo
  const current = inRange.reduce((s, x) => s + x.value, 0);
  const currentToDate = inRange
    .filter((x) => x.eventDate <= asOf)
    .reduce((s, x) => s + x.value, 0);

  const asOfYear = Number(asOf.slice(0, 4));
  const total = daysInYear(year);
  const elapsed =
    asOfYear < year ? 0 : asOfYear > year ? total : dayOfYear(asOf);
  const expected = (target * elapsed) / total;

  return {
    target,
    current,
    achieved: satisfies(comparator, current, target),
    pace: {
      asOf,
      currentToDate,
      expected: round1(expected),
      delta: round1(currentToDate - expected),
    },
  };
}
```

- [ ] **Step 5: Rozszerz eksport biblioteki**

Modify `libs/domain/src/index.ts` — dopisz pod istniejącą linią:

```typescript
export * from './lib/domain';
export * from './lib/goals/types';
export * from './lib/goals/engine';
```

- [ ] **Step 6: Uruchom testy — mają przejść**

Run: `pnpm nx test domain`
Expected: PASS — wszystkie `describe` zielone.

- [ ] **Step 7: Usuń prototyp (wchłonięty; pliki nietrackowane, więc zwykły `rm`)**

```bash
rm -f libs/domain/src/lib/goals-engine.prototype.ts libs/domain/src/lib/NOTES-goals-engine.md
```

- [ ] **Step 8: Commit**

```bash
git add libs/domain/src/lib/goals libs/domain/src/index.ts
git commit -m "#9 Silnik postępu celów (CUMULATIVE/THRESHOLD) w libs/domain"
```

---

## Task 2: Modele Prisma `Goal` + `ManualEntry`

**Files:**
- Modify: `libs/database/prisma/schema.prisma`
- Create: `libs/database/prisma/migrations/<timestamp>_add_goals/migration.sql` (przez CLI)

**Interfaces:**
- Consumes: istniejący `model User` (dodajemy do niego back-relacje).
- Produces (typy z `@lifehub/database`): `Goal`, `ManualEntry`, enumy `GoalShape` (`CUMULATIVE`/`THRESHOLD`), `Comparator` (`GTE`/`LTE`), `TargetKind` (`FIXED`/`CALENDAR`). Kolumny `Goal`: `id, userId, name, year, sourceKey, params (Json), shape, comparator, targetKind, targetValue (Float?), targetFactor (Float?), createdAt`. Kolumny `ManualEntry`: `id, userId, goalId, eventDate (Date), value (Float), note (String?), createdAt`.

> **Wymaganie środowiskowe:** ten task wymaga działającego Postgresa (`docker compose -f docker-compose.dev.yml up -d db`) i ustawionego `DATABASE_URL`, bo `prisma migrate dev` łączy się z bazą.

- [ ] **Step 1: Dopisz enumy i modele do schematu**

Modify `libs/database/prisma/schema.prisma` — dodaj do `model User` back-relacje (w ciele modelu):

```prisma
  goals         Goal[]
  manualEntries ManualEntry[]
```

Następnie dopisz na końcu pliku:

```prisma
/// Kształt celu — pokrywa sumy/liczniki (CUMULATIVE) i progi (THRESHOLD).
enum GoalShape {
  CUMULATIVE
  THRESHOLD
}

/// Kierunek porównania z targetem.
enum Comparator {
  GTE
  LTE
}

/// Rodzaj targetu: stała liczba albo formuła kalendarzowa (factor × dni kwalifikowane).
enum TargetKind {
  FIXED
  CALENDAR
}

/// Roczny cel. Dokładnie jedno źródło (`sourceKey` + `params`); postęp liczony
/// na żywo z wkładów strategii, nie materializowany. Własność per-user (ADR 0001).
model Goal {
  id           String     @id @default(uuid())
  userId       String
  name         String
  year         Int
  sourceKey    String
  params       Json       @default("{}")
  shape        GoalShape
  comparator   Comparator
  targetKind   TargetKind
  targetValue  Float? // ustawione dla FIXED
  targetFactor Float? // ustawione dla CALENDAR
  createdAt    DateTime   @default(now())

  user    User          @relation(fields: [userId], references: [id])
  entries ManualEntry[]

  @@index([userId, year])
}

/// Pseudo-moduł celów ręcznych. Wpis wisi na konkretnym celu (`goalId`),
/// nie na globalnej nazwie metryki. Czytany przez strategię `manual`.
model ManualEntry {
  id        String   @id @default(uuid())
  userId    String
  goalId    String
  eventDate DateTime @db.Date
  value     Float
  note      String?
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id])
  goal Goal @relation(fields: [goalId], references: [id])

  @@index([userId, goalId])
}
```

- [ ] **Step 2: Wygeneruj migrację**

Run: `cd libs/database && pnpm exec prisma migrate dev --name add_goals`
Expected: powstaje `libs/database/prisma/migrations/<timestamp>_add_goals/migration.sql` z `CREATE TYPE`/`CREATE TABLE`; migracja aplikuje się do bazy dev; klient przegenerowany.

- [ ] **Step 3: Potwierdź, że klient się generuje i typy są dostępne**

Run: `pnpm nx run database:prisma-generate`
Expected: PASS — brak błędów; katalog `libs/database/src/generated/prisma` zaktualizowany.

- [ ] **Step 4: Potwierdź, że biblioteka się buduje z nowymi typami**

Run: `pnpm nx build database`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add libs/database/prisma/schema.prisma libs/database/prisma/migrations
git commit -m "#9 Modele Goal i ManualEntry + migracja add_goals"
```

---

## Task 3: Interfejs `ContributionSource` + rejestr

**Files:**
- Create: `apps/api/src/app/goals/contribution-source.ts`
- Create: `apps/api/src/app/goals/contribution-source.registry.ts`
- Test: `apps/api/src/app/goals/contribution-source.registry.spec.ts`

**Interfaces:**
- Consumes: `Contribution` z `@lifehub/domain`.
- Produces:
  - `interface ContributionContext { userId: string; year: number; goalId: string; params: Record<string, unknown> }`
  - `interface ContributionSource { readonly key: string; emit(ctx: ContributionContext): Promise<Contribution[]>; qualifyingDays?(ctx: ContributionContext): Promise<number> }`
  - `const CONTRIBUTION_SOURCES: unique symbol`-owy token (`InjectionToken`) do wstrzykiwania listy strategii.
  - `class ContributionSourceRegistry { has(key: string): boolean; get(key: string): ContributionSource }` — `get` rzuca, gdy brak.

- [ ] **Step 1: Napisz interfejs i token**

Create `apps/api/src/app/goals/contribution-source.ts`:

```typescript
import type { Contribution } from '@lifehub/domain';

/** Kontekst przekazywany strategii przy liczeniu jednego celu. */
export interface ContributionContext {
  userId: string;
  year: number;
  goalId: string;
  params: Record<string, unknown>;
}

/**
 * Strategia źródła wkładów. Kod, nie dane — czyta tabelę modułu wprost
 * (strumień jest interfejsem, nie tabelą). `qualifyingDays` wymagane tylko
 * dla celów z targetem CALENDAR (np. formuła streaka).
 */
export interface ContributionSource {
  readonly key: string;
  emit(ctx: ContributionContext): Promise<Contribution[]>;
  qualifyingDays?(ctx: ContributionContext): Promise<number>;
}

/** Token DI: wstrzykuje tablicę wszystkich zarejestrowanych strategii. */
export const CONTRIBUTION_SOURCES = Symbol('CONTRIBUTION_SOURCES');
```

- [ ] **Step 2: Napisz test rejestru (czerwony)**

Create `apps/api/src/app/goals/contribution-source.registry.spec.ts`:

```typescript
import { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';

const fakeSource = (key: string): ContributionSource => ({
  key,
  emit: jest.fn().mockResolvedValue([]),
});

describe('ContributionSourceRegistry', () => {
  it('zwraca strategię po kluczu', () => {
    const manual = fakeSource('manual');
    const registry = new ContributionSourceRegistry([manual]);

    expect(registry.has('manual')).toBe(true);
    expect(registry.get('manual')).toBe(manual);
  });

  it('has() zwraca false dla nieznanego klucza', () => {
    const registry = new ContributionSourceRegistry([fakeSource('manual')]);
    expect(registry.has('climbing.sessions')).toBe(false);
  });

  it('get() rzuca dla nieznanego klucza', () => {
    const registry = new ContributionSourceRegistry([fakeSource('manual')]);
    expect(() => registry.get('nope')).toThrow('Nieznane źródło wkładów: nope');
  });
});
```

- [ ] **Step 3: Uruchom test — ma się wysypać**

Run: `pnpm nx test api`
Expected: FAIL — `Cannot find module './contribution-source.registry'`.

- [ ] **Step 4: Napisz rejestr**

Create `apps/api/src/app/goals/contribution-source.registry.ts`:

```typescript
import { Inject, Injectable } from '@nestjs/common';
import {
  CONTRIBUTION_SOURCES,
  type ContributionSource,
} from './contribution-source';

/** Rejestr strategii, indeksowany po `key`. Jeden cel = jedno źródło. */
@Injectable()
export class ContributionSourceRegistry {
  private readonly byKey = new Map<string, ContributionSource>();

  constructor(
    @Inject(CONTRIBUTION_SOURCES) sources: ContributionSource[],
  ) {
    for (const source of sources) {
      this.byKey.set(source.key, source);
    }
  }

  has(key: string): boolean {
    return this.byKey.has(key);
  }

  get(key: string): ContributionSource {
    const source = this.byKey.get(key);
    if (!source) {
      throw new Error(`Nieznane źródło wkładów: ${key}`);
    }
    return source;
  }
}
```

- [ ] **Step 5: Uruchom testy — mają przejść**

Run: `pnpm nx test api`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/app/goals/contribution-source.ts apps/api/src/app/goals/contribution-source.registry.ts apps/api/src/app/goals/contribution-source.registry.spec.ts
git commit -m "#9 Interfejs ContributionSource i rejestr strategii"
```

---

## Task 4: Strategia `manual` (odczyt) + `ManualEntryService` (zapis)

**Files:**
- Create: `apps/api/src/app/goals/sources/manual.source.ts`
- Test: `apps/api/src/app/goals/sources/manual.source.spec.ts`
- Create: `apps/api/src/app/goals/manual-entry.service.ts`
- Test: `apps/api/src/app/goals/manual-entry.service.spec.ts`

**Interfaces:**
- Consumes: `PrismaService` z `@lifehub/database`; `ContributionSource`/`ContributionContext` z Task 3; `Contribution` z `@lifehub/domain`.
- Produces:
  - `class ManualSource implements ContributionSource` — `key = 'manual'`; `emit` czyta `ManualEntry` scoped `{ userId, goalId }`, mapuje `eventDate → 'YYYY-MM-DD'`.
  - `class ManualEntryService` — `create(userId: string, goalId: string, input: { eventDate: string; value: number; note?: string }): Promise<ManualEntry>` (zapis scoped `userId`).

- [ ] **Step 1: Napisz test strategii `manual` (czerwony)**

Create `apps/api/src/app/goals/sources/manual.source.spec.ts`:

```typescript
import { PrismaService } from '@lifehub/database';
import { ManualSource } from './manual.source';

describe('ManualSource', () => {
  it('czyta wpisy ręczne scoped userId+goalId i mapuje na wkłady', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 'm1', eventDate: new Date('2026-05-01T00:00:00Z'), value: 1 },
      { id: 'm2', eventDate: new Date('2026-06-02T00:00:00Z'), value: 2 },
    ]);
    const prisma = { manualEntry: { findMany } } as unknown as PrismaService;
    const source = new ManualSource(prisma);

    const contribs = await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: {},
    });

    expect(source.key).toBe('manual');
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', goalId: 'g1' },
    });
    expect(contribs).toEqual([
      { eventDate: '2026-05-01', value: 1, ref: 'm1' },
      { eventDate: '2026-06-02', value: 2, ref: 'm2' },
    ]);
  });
});
```

- [ ] **Step 2: Uruchom test — ma się wysypać**

Run: `pnpm nx test api`
Expected: FAIL — `Cannot find module './manual.source'`.

- [ ] **Step 3: Napisz strategię `manual`**

Create `apps/api/src/app/goals/sources/manual.source.ts`:

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { Contribution } from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../contribution-source';

/** Format daty zdarzenia jako 'YYYY-MM-DD' (UTC) — kontrakt `Contribution`. */
const toEventDate = (d: Date): string => d.toISOString().slice(0, 10);

/**
 * Wbudowana strategia celów ręcznych. Czyta tabelę `ManualEntry` wprost,
 * scoped właścicielem celu i samym celem (`goalId`).
 */
@Injectable()
export class ManualSource implements ContributionSource {
  readonly key = 'manual';

  constructor(private readonly prisma: PrismaService) {}

  async emit(ctx: ContributionContext): Promise<Contribution[]> {
    const rows = await this.prisma.manualEntry.findMany({
      where: { userId: ctx.userId, goalId: ctx.goalId },
    });
    return rows.map((r) => ({
      eventDate: toEventDate(r.eventDate),
      value: r.value,
      ref: r.id,
    }));
  }
}
```

- [ ] **Step 4: Napisz test `ManualEntryService` (czerwony)**

Create `apps/api/src/app/goals/manual-entry.service.spec.ts`:

```typescript
import { PrismaService } from '@lifehub/database';
import { ManualEntryService } from './manual-entry.service';

describe('ManualEntryService', () => {
  it('zapisuje wpis ręczny scoped userId i goalId', async () => {
    const created = { id: 'm1' };
    const create = jest.fn().mockResolvedValue(created);
    const prisma = { manualEntry: { create } } as unknown as PrismaService;
    const service = new ManualEntryService(prisma);

    const result = await service.create('u1', 'g1', {
      eventDate: '2026-05-01',
      value: 1,
      note: 'medytacja',
    });

    expect(result).toBe(created);
    expect(create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        goalId: 'g1',
        eventDate: new Date('2026-05-01T00:00:00.000Z'),
        value: 1,
        note: 'medytacja',
      },
    });
  });
});
```

- [ ] **Step 5: Uruchom test — ma się wysypać**

Run: `pnpm nx test api`
Expected: FAIL — `Cannot find module './manual-entry.service'`.

- [ ] **Step 6: Napisz `ManualEntryService`**

Create `apps/api/src/app/goals/manual-entry.service.ts`:

```typescript
import { Injectable } from '@nestjs/common';
import { ManualEntry, PrismaService } from '@lifehub/database';

/** Dane wejściowe pojedynczego wpisu ręcznego. */
export interface CreateManualEntryInput {
  eventDate: string; // ISO 'YYYY-MM-DD'
  value: number;
  note?: string;
}

/** Zapis celów ręcznych (pseudo-moduł `manual`). Zawsze scoped `userId`. */
@Injectable()
export class ManualEntryService {
  constructor(private readonly prisma: PrismaService) {}

  create(
    userId: string,
    goalId: string,
    input: CreateManualEntryInput,
  ): Promise<ManualEntry> {
    return this.prisma.manualEntry.create({
      data: {
        userId,
        goalId,
        eventDate: new Date(`${input.eventDate}T00:00:00.000Z`),
        value: input.value,
        note: input.note,
      },
    });
  }
}
```

- [ ] **Step 7: Uruchom testy — mają przejść**

Run: `pnpm nx test api`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/app/goals/sources apps/api/src/app/goals/manual-entry.service.ts apps/api/src/app/goals/manual-entry.service.spec.ts
git commit -m "#9 Strategia manual (odczyt) i ManualEntryService (zapis)"
```

---

## Task 5: `GoalsService` — rozwiązanie targetu + liczenie stanu

**Files:**
- Create: `apps/api/src/app/goals/goals.service.ts`
- Test: `apps/api/src/app/goals/goals.service.spec.ts`

**Interfaces:**
- Consumes: `ContributionSourceRegistry` (Task 3); `computeGoalState`, `GoalState` z `@lifehub/domain`; `PrismaService` z `@lifehub/database`.
- Produces:
  - `class GoalsService`:
    - `getState(userId: string, goalId: string, asOf: string): Promise<GoalState>` — ładuje cel scoped `userId` (rzuca `NotFoundException`, gdy brak), rozwiązuje target, zbiera wkłady, woła silnik.
    - `list(userId: string, asOf: string): Promise<Array<{ id: string; name: string; state: GoalState }>>`.
    - `today(): string` — pomocnik `asOf` z zegara serwera ('YYYY-MM-DD'); kontroler go używa.

- [ ] **Step 1: Napisz test (czerwony)**

Create `apps/api/src/app/goals/goals.service.spec.ts`:

```typescript
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { GoalsService } from './goals.service';
import { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';

const source = (over: Partial<ContributionSource> = {}): ContributionSource => ({
  key: 'manual',
  emit: jest.fn().mockResolvedValue([
    { eventDate: '2026-03-01', value: 30, ref: 'm1' },
  ]),
  ...over,
});

const goalRow = (over: Record<string, unknown> = {}) => ({
  id: 'g1',
  userId: 'u1',
  name: 'Cel',
  year: 2026,
  sourceKey: 'manual',
  params: {},
  shape: 'CUMULATIVE',
  comparator: 'GTE',
  targetKind: 'FIXED',
  targetValue: 100,
  targetFactor: null,
  ...over,
});

const buildService = (goal: unknown, src: ContributionSource) => {
  const prisma = {
    goal: {
      findFirst: jest.fn().mockResolvedValue(goal),
      findMany: jest.fn().mockResolvedValue(goal ? [goal] : []),
    },
  } as unknown as PrismaService;
  const registry = new ContributionSourceRegistry([src]);
  return { service: new GoalsService(prisma, registry), prisma };
};

describe('GoalsService.getState', () => {
  it('liczy stan celu FIXED/CUMULATIVE przez silnik', async () => {
    const { service } = buildService(goalRow(), source());
    const state = await service.getState('u1', 'g1', '2026-06-01');
    expect(state.target).toBe(100);
    expect(state.current).toBe(30);
    expect(state.achieved).toBe(false);
  });

  it('rzuca NotFound, gdy cel nie należy do użytkownika', async () => {
    const { service, prisma } = buildService(null, source());
    await expect(service.getState('u1', 'gX', '2026-06-01')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.goal.findFirst).toHaveBeenCalledWith({
      where: { id: 'gX', userId: 'u1' },
    });
  });

  it('rozwiązuje target CALENDAR jako factor × qualifyingDays', async () => {
    const src = source({
      qualifyingDays: jest.fn().mockResolvedValue(365),
    });
    const { service } = buildService(
      goalRow({ targetKind: 'CALENDAR', targetValue: null, targetFactor: 0.95 }),
      src,
    );
    const state = await service.getState('u1', 'g1', '2026-06-01');
    expect(state.target).toBe(346.75); // 0.95 × 365
  });

  it('rzuca, gdy CALENDAR a źródło nie umie qualifyingDays', async () => {
    const { service } = buildService(
      goalRow({ targetKind: 'CALENDAR', targetValue: null, targetFactor: 0.95 }),
      source(), // brak qualifyingDays
    );
    await expect(service.getState('u1', 'g1', '2026-06-01')).rejects.toThrow(
      'nie dostarcza dni kwalifikowanych',
    );
  });
});
```

- [ ] **Step 2: Uruchom test — ma się wysypać**

Run: `pnpm nx test api`
Expected: FAIL — `Cannot find module './goals.service'`.

- [ ] **Step 3: Napisz `GoalsService`**

Create `apps/api/src/app/goals/goals.service.ts`:

```typescript
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Goal, PrismaService } from '@lifehub/database';
import { computeGoalState, type GoalState } from '@lifehub/domain';
import { ContributionSourceRegistry } from './contribution-source.registry';
import type {
  ContributionContext,
  ContributionSource,
} from './contribution-source';

/** Liczy stan celów na żywo. Zawsze scoped `userId`. */
@Injectable()
export class GoalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ContributionSourceRegistry,
  ) {}

  /** 'YYYY-MM-DD' z zegara serwera — domyślne "dziś" dla tempa. */
  today(): string {
    return new Date().toISOString().slice(0, 10);
  }

  async getState(
    userId: string,
    goalId: string,
    asOf: string,
  ): Promise<GoalState> {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
    });
    if (!goal) {
      throw new NotFoundException(`Cel ${goalId} nie istnieje`);
    }
    return this.computeFor(goal, asOf);
  }

  async list(
    userId: string,
    asOf: string,
  ): Promise<Array<{ id: string; name: string; state: GoalState }>> {
    const goals = await this.prisma.goal.findMany({ where: { userId } });
    return Promise.all(
      goals.map(async (goal) => ({
        id: goal.id,
        name: goal.name,
        state: await this.computeFor(goal, asOf),
      })),
    );
  }

  private async computeFor(goal: Goal, asOf: string): Promise<GoalState> {
    const source = this.registry.get(goal.sourceKey);
    const ctx: ContributionContext = {
      userId: goal.userId,
      goalId: goal.id,
      year: goal.year,
      params: (goal.params ?? {}) as Record<string, unknown>,
    };
    const target = await this.resolveTarget(goal, source, ctx);
    const contributions = await source.emit(ctx);
    return computeGoalState({
      shape: goal.shape,
      comparator: goal.comparator,
      target,
      contributions,
      year: goal.year,
      asOf,
    });
  }

  private async resolveTarget(
    goal: Goal,
    source: ContributionSource,
    ctx: ContributionContext,
  ): Promise<number> {
    if (goal.targetKind === 'FIXED') {
      if (goal.targetValue === null) {
        throw new BadRequestException('Cel FIXED bez targetValue');
      }
      return goal.targetValue;
    }
    // CALENDAR
    if (goal.targetFactor === null) {
      throw new BadRequestException('Cel CALENDAR bez targetFactor');
    }
    if (!source.qualifyingDays) {
      throw new BadRequestException(
        `Źródło ${source.key} nie dostarcza dni kwalifikowanych dla celu CALENDAR`,
      );
    }
    return goal.targetFactor * (await source.qualifyingDays(ctx));
  }
}
```

- [ ] **Step 4: Uruchom testy — mają przejść**

Run: `pnpm nx test api`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/app/goals/goals.service.ts apps/api/src/app/goals/goals.service.spec.ts
git commit -m "#9 GoalsService: rozwiązanie targetu i liczenie stanu na żywo"
```

---

## Task 6: Kontroler, DTO, moduł i wpięcie w aplikację

**Files:**
- Create: `apps/api/src/app/goals/goals.dto.ts`
- Create: `apps/api/src/app/goals/goals.controller.ts`
- Test: `apps/api/src/app/goals/goals.controller.spec.ts`
- Create: `apps/api/src/app/goals/goals.module.ts`
- Modify: `apps/api/src/app/app.module.ts`

**Interfaces:**
- Consumes: `GoalsService` (Task 5), `ManualEntryService` (Task 4), `ContributionSourceRegistry` (Task 3), `ManualSource` (Task 4), `CONTRIBUTION_SOURCES` (Task 3), `CurrentUser` z `../auth/current-user.decorator`.
- Produces: endpointy `POST /goals`, `GET /goals`, `GET /goals/:id`, `POST /goals/:id/entries`; `GoalsModule`.

- [ ] **Step 1: Napisz DTO i walidację**

Create `apps/api/src/app/goals/goals.dto.ts`:

```typescript
import { BadRequestException } from '@nestjs/common';
import { Comparator, GoalShape, TargetKind } from '@lifehub/database';

/** Ciało żądania utworzenia celu. */
export interface CreateGoalDto {
  name: string;
  year: number;
  sourceKey: string;
  params?: Record<string, unknown>;
  shape: GoalShape;
  comparator: Comparator;
  targetKind: TargetKind;
  targetValue?: number; // wymagane dla FIXED
  targetFactor?: number; // wymagane dla CALENDAR
}

/** Ciało żądania dodania wpisu ręcznego. */
export interface CreateEntryDto {
  eventDate: string; // 'YYYY-MM-DD'
  value: number;
  note?: string;
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

/** Minimalna walidacja celu — spójność targetu z jego rodzajem. */
export function validateCreateGoal(dto: CreateGoalDto): void {
  if (!dto.name?.trim()) throw new BadRequestException('name wymagane');
  if (!Number.isInteger(dto.year)) throw new BadRequestException('year musi być liczbą całkowitą');
  if (dto.shape !== 'CUMULATIVE' && dto.shape !== 'THRESHOLD')
    throw new BadRequestException('shape musi być CUMULATIVE|THRESHOLD');
  if (dto.comparator !== 'GTE' && dto.comparator !== 'LTE')
    throw new BadRequestException('comparator musi być GTE|LTE');
  if (dto.targetKind === 'FIXED' && typeof dto.targetValue !== 'number')
    throw new BadRequestException('FIXED wymaga targetValue');
  if (dto.targetKind === 'CALENDAR' && typeof dto.targetFactor !== 'number')
    throw new BadRequestException('CALENDAR wymaga targetFactor');
}

/** Minimalna walidacja wpisu ręcznego. */
export function validateCreateEntry(dto: CreateEntryDto): void {
  if (!isoDate.test(dto.eventDate ?? ''))
    throw new BadRequestException('eventDate musi być w formacie YYYY-MM-DD');
  if (typeof dto.value !== 'number') throw new BadRequestException('value musi być liczbą');
}
```

- [ ] **Step 2: Napisz test kontrolera (czerwony)**

Create `apps/api/src/app/goals/goals.controller.spec.ts`:

```typescript
import { BadRequestException } from '@nestjs/common';
import { GoalsController } from './goals.controller';
import type { GoalsService } from './goals.service';
import type { ManualEntryService } from './manual-entry.service';
import type { ContributionSourceRegistry } from './contribution-source.registry';

const buildController = (over: {
  registryHas?: boolean;
  createGoal?: jest.Mock;
  getState?: jest.Mock;
  list?: jest.Mock;
  createEntry?: jest.Mock;
  goalSourceKey?: string;
} = {}) => {
  const prismaCreate = over.createGoal ?? jest.fn().mockResolvedValue({ id: 'g1' });
  const goals = {
    today: () => '2026-06-01',
    getState: over.getState ?? jest.fn().mockResolvedValue({ target: 100, current: 0, achieved: false, pace: null }),
    list: over.list ?? jest.fn().mockResolvedValue([]),
    createGoal: prismaCreate,
    findSourceKey: jest.fn().mockResolvedValue(over.goalSourceKey ?? 'manual'),
  } as unknown as GoalsService;
  const entries = {
    create: over.createEntry ?? jest.fn().mockResolvedValue({ id: 'm1' }),
  } as unknown as ManualEntryService;
  const registry = {
    has: jest.fn().mockReturnValue(over.registryHas ?? true),
  } as unknown as ContributionSourceRegistry;
  return { controller: new GoalsController(goals, entries, registry), goals, entries, registry };
};

describe('GoalsController', () => {
  it('POST /goals odrzuca nieznany sourceKey', async () => {
    const { controller } = buildController({ registryHas: false });
    await expect(
      controller.create('u1', {
        name: 'Bieg', year: 2026, sourceKey: 'xxx',
        shape: 'CUMULATIVE', comparator: 'GTE', targetKind: 'FIXED', targetValue: 500,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('GET /goals/:id zwraca stan z asOf = today gdy brak query', async () => {
    const getState = jest.fn().mockResolvedValue({ target: 1, current: 1, achieved: true, pace: null });
    const { controller } = buildController({ getState });
    const res = await controller.getOne('u1', 'g1', undefined);
    expect(getState).toHaveBeenCalledWith('u1', 'g1', '2026-06-01');
    expect(res.achieved).toBe(true);
  });

  it('POST /goals/:id/entries odrzuca cel nie-manual', async () => {
    const { controller } = buildController({ goalSourceKey: 'climbing.sessions' });
    await expect(
      controller.addEntry('u1', 'g1', { eventDate: '2026-05-01', value: 1 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
```

- [ ] **Step 3: Uruchom test — ma się wysypać**

Run: `pnpm nx test api`
Expected: FAIL — `Cannot find module './goals.controller'`.

- [ ] **Step 4: Dodaj metody zapisu do `GoalsService`**

Modify `apps/api/src/app/goals/goals.service.ts` — dodaj do klasy `GoalsService` (import `Goal` już jest; dodaj import DTO):

```typescript
// u góry pliku:
import type { CreateGoalDto } from './goals.dto';
```

```typescript
  /** Tworzy cel dla właściciela. `params` domyślnie `{}`. */
  createGoal(userId: string, dto: CreateGoalDto): Promise<Goal> {
    return this.prisma.goal.create({
      data: {
        userId,
        name: dto.name,
        year: dto.year,
        sourceKey: dto.sourceKey,
        params: dto.params ?? {},
        shape: dto.shape,
        comparator: dto.comparator,
        targetKind: dto.targetKind,
        targetValue: dto.targetKind === 'FIXED' ? dto.targetValue ?? null : null,
        targetFactor: dto.targetKind === 'CALENDAR' ? dto.targetFactor ?? null : null,
      },
    });
  }

  /** Zwraca `sourceKey` celu należącego do użytkownika (albo rzuca NotFound). */
  async findSourceKey(userId: string, goalId: string): Promise<string> {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
      select: { sourceKey: true },
    });
    if (!goal) {
      throw new NotFoundException(`Cel ${goalId} nie istnieje`);
    }
    return goal.sourceKey;
  }
```

- [ ] **Step 5: Napisz kontroler**

Create `apps/api/src/app/goals/goals.controller.ts`:

```typescript
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import type { GoalState } from '@lifehub/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import { GoalsService } from './goals.service';
import { ManualEntryService } from './manual-entry.service';
import { ContributionSourceRegistry } from './contribution-source.registry';
import {
  CreateEntryDto,
  CreateGoalDto,
  validateCreateEntry,
  validateCreateGoal,
} from './goals.dto';

@Controller('goals')
export class GoalsController {
  constructor(
    private readonly goals: GoalsService,
    private readonly entries: ManualEntryService,
    private readonly registry: ContributionSourceRegistry,
  ) {}

  /** Utwórz cel. Waliduje kształt targetu i istnienie źródła. */
  @Post()
  async create(
    @CurrentUser() userId: string,
    @Body() dto: CreateGoalDto,
  ): Promise<{ id: string }> {
    validateCreateGoal(dto);
    if (!this.registry.has(dto.sourceKey)) {
      throw new BadRequestException(`Nieznane źródło: ${dto.sourceKey}`);
    }
    const goal = await this.goals.createGoal(userId, dto);
    return { id: goal.id };
  }

  /** Lista celów wraz z policzonym stanem. */
  @Get()
  list(
    @CurrentUser() userId: string,
    @Query('asOf') asOf?: string,
  ): Promise<Array<{ id: string; name: string; state: GoalState }>> {
    return this.goals.list(userId, asOf ?? this.goals.today());
  }

  /** Stan pojedynczego celu. */
  @Get(':id')
  getOne(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Query('asOf') asOf?: string,
  ): Promise<GoalState> {
    return this.goals.getState(userId, id, asOf ?? this.goals.today());
  }

  /** Dodaj wpis ręczny — tylko dla celów o źródle `manual`. */
  @Post(':id/entries')
  async addEntry(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: CreateEntryDto,
  ): Promise<{ id: string }> {
    validateCreateEntry(dto);
    const sourceKey = await this.goals.findSourceKey(userId, id);
    if (sourceKey !== 'manual') {
      throw new BadRequestException('Wpisy ręczne tylko dla celów o źródle manual');
    }
    const entry = await this.entries.create(userId, id, dto);
    return { id: entry.id };
  }
}
```

- [ ] **Step 6: Napisz moduł**

Create `apps/api/src/app/goals/goals.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { CONTRIBUTION_SOURCES } from './contribution-source';
import { ContributionSourceRegistry } from './contribution-source.registry';
import { ManualSource } from './sources/manual.source';
import { ManualEntryService } from './manual-entry.service';
import { GoalsService } from './goals.service';
import { GoalsController } from './goals.controller';

@Module({
  controllers: [GoalsController],
  providers: [
    ManualSource,
    ManualEntryService,
    GoalsService,
    ContributionSourceRegistry,
    // Lista strategii wstrzykiwana do rejestru. Kolejne moduły (wspinaczka,
    // książki, ...) dopiszą tu swoje źródła.
    {
      provide: CONTRIBUTION_SOURCES,
      useFactory: (manual: ManualSource) => [manual],
      inject: [ManualSource],
    },
  ],
})
export class GoalsModule {}
```

- [ ] **Step 7: Wepnij moduł w aplikację**

Modify `apps/api/src/app/app.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { DatabaseModule } from '@lifehub/database';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { GoalsModule } from './goals/goals.module';

@Module({
  imports: [DatabaseModule, AuthModule, UserModule, GoalsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
```

- [ ] **Step 8: Uruchom testy — mają przejść**

Run: `pnpm nx test api`
Expected: PASS.

- [ ] **Step 9: Zweryfikuj build i lint**

Run: `pnpm nx run-many -t build lint --projects=api,domain,database`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add apps/api/src/app/goals apps/api/src/app/app.module.ts
git commit -m "#9 Endpointy celów, walidacja DTO i wpięcie GoalsModule"
```

---

## Self-Review

**Spec coverage (issue #9 + ticket 001):**
- `GoalDefinition` + dwa kształty → Task 2 (model), Task 1 (silnik). ✅
- Silnik na żywo: rok kalendarzowy, narastająco, zamrożenie → Task 1 (`computeGoalState`, testy tempa/zamrożenia). ✅
- Rejestr strategii (jeden cel = jedno źródło) → Task 3. ✅
- Pseudo-moduł `manual_entries` → Task 2 (model), Task 4 (odczyt+zapis). ✅
- API zwracające stan celu, bez UI → Task 6. ✅
- Formuła kalendarzowa (95% streaka) → Task 5 (`resolveTarget` CALENDAR) + interfejs `qualifyingDays` (Task 3). ✅
- `userId` NOT NULL, scoping (ADR 0001 / #34) → Global Constraints; każdy odczyt/zapis `where: { userId }`, `userId` z `@CurrentUser()`. ✅

**Uwaga wdrożeniowa:** dla #9 istnieje tylko jedna realna strategia (`manual`) — tabele modułów (wspinaczka, książki, streak) powstają w kolejnych zadaniach etapu 1 i wtedy dopisują własne `ContributionSource` do listy w `goals.module.ts`. Formuła CALENDAR jest w pełni obsłużona po stronie kręgosłupa, choć jej pierwszy konsument (`stretching.streakDays`) przyjdzie z modułem rozciągania.
