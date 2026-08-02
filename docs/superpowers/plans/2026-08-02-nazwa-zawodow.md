# Nazwa zawodów na liście — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pozwolić wpisać wymaganą nazwę sesji zawodów (`COMPETITION`) w kroku 1 kreatora i pokazać ją od razu na liście „Historia wspinania".

**Architecture:** Nowa nullable kolumna `name` na `ClimbingSession` (NULL dla treningu). Backend waliduje wymaganą nazwę dla COMPETITION, zapisuje ją i zwraca w liście historii. Front dodaje pole nazwy w panelu formatu (krok 1), bramkuje „Dalej"/„Zapisz" na niepustą nazwę, wysyła ją, a lista renderuje.

**Tech Stack:** Nx monorepo, NestJS + Prisma (Postgres) backend, Angular 20 (signals, PrimeNG) front, vitest (`@angular/build:unit-test`) + jest (api).

## Global Constraints

- Język: kod/komentarze/testy/błędy po **angielsku**; teksty UI po **polsku**.
- Daty: nigdy nie zerować godziny; reużyć `toEventDate()` (bez duplikacji).
- Angular: standalone, sygnały, `@if`/`@for`/`@switch`, `ViewEncapsulation.None`, PrimeNG; BEM `lh-*`; dark = klasa `:root.lh-dark`.
- Zakres: nazwa TYLKO dla `COMPETITION`; `HISTOGRAM` ma `name = NULL` i nie zmienia zachowania.
- Nazwa **wymagana** dla zawodów (front bramkuje krok 1 i zapis; backend waliduje).
- Quality gate przed oddaniem: `pnpm nx run-many -t lint test build typecheck --all`, potem `pnpm nx format:check --all` (format:write jeśli trzeba). Wszystko zielone.
- Nazwy pól backend↔front 1:1: `name`.

---

### Task 1: Migracja bazy — kolumna `name` na `ClimbingSession`

**Files:**
- Modify: `libs/database/prisma/schema.prisma` (model `ClimbingSession`)
- Create: `libs/database/prisma/migrations/<timestamp>_add_session_name/migration.sql`
- Regenerate: `libs/database/src/generated/prisma/**` (Prisma client, committed)

**Interfaces:**
- Produces: `ClimbingSession.name: String?` (Prisma model field) — konsumowane przez backend (Task 2).

- [ ] **Step 1: Dodać pole do schematu**

W `libs/database/prisma/schema.prisma`, w modelu `ClimbingSession`, pod linią `notes String?` dodać:

```prisma
  name        String? // competition name (ticket: nazwa zawodów); NULL for HISTOGRAM
```

- [ ] **Step 2: Podnieść lokalną bazę deweloperską (jeśli nie działa)**

Run: `docker compose -f docker-compose.dev.yml up -d`
Expected: kontener Postgres wstaje (potrzebny do `migrate dev`).

- [ ] **Step 3: Wygenerować migrację + klienta**

Run: `pnpm prisma migrate dev --name add_session_name --schema libs/database/prisma/schema.prisma`
Expected: tworzy katalog migracji z `migration.sql` zawierającym `ALTER TABLE "ClimbingSession" ADD COLUMN "name" TEXT;` i regeneruje klienta.

Fallback (gdy baza niedostępna): utwórz ręcznie katalog `libs/database/prisma/migrations/$(date +%Y%m%d%H%M%S)_add_session_name/migration.sql` z treścią:
```sql
-- AlterTable
ALTER TABLE "ClimbingSession" ADD COLUMN "name" TEXT;
```
a następnie `pnpm prisma generate --schema libs/database/prisma/schema.prisma`.

- [ ] **Step 4: Zweryfikować regenerację klienta**

Run: `pnpm nx typecheck database` (lub `pnpm nx build database`)
Expected: PASS — wygenerowany typ `ClimbingSession` zawiera `name: string | null`.

Sanity: `grep -q "name" libs/database/src/generated/prisma/models/ClimbingSession.ts` powinno trafić.

- [ ] **Step 5: Commit**

```bash
git add libs/database/prisma/schema.prisma libs/database/prisma/migrations libs/database/src/generated
git commit -m "feat: add nullable name column to ClimbingSession"
```

---

### Task 2: Backend — walidacja, zapis i zwrot `name`

**Files:**
- Modify: `apps/api/src/app/climbing/climbing.dto.ts` (`CreateSessionDto`, `SessionListItemDto`, `validateCompetition`)
- Modify: `apps/api/src/app/climbing/climbing.service.ts` (create COMPETITION; list-builder map)
- Test: `apps/api/src/app/climbing/climbing.dto.spec.ts`, `apps/api/src/app/climbing/climbing.service.spec.ts`

**Interfaces:**
- Consumes: `ClimbingSession.name` (Task 1).
- Produces: `CreateSessionDto.name?: string`; `SessionListItemDto.name: string | null` — konsumowane przez front (Task 3, 4).

- [ ] **Step 1: Test walidacji (RED)**

W `climbing.dto.spec.ts` dodać do bloku testów `validateCreateSession`:

```ts
it('rejects a COMPETITION session without a name', () => {
  const dto = validCompetitionDto();
  delete (dto as { name?: string }).name;
  expect(() => validateCreateSession(dto)).toThrow('COMPETITION session requires name');
});

it('rejects a COMPETITION session with a blank name', () => {
  const dto = { ...validCompetitionDto(), name: '   ' };
  expect(() => validateCreateSession(dto)).toThrow('COMPETITION session requires name');
});

it('accepts a COMPETITION session with a name', () => {
  const dto = { ...validCompetitionDto(), name: 'MP 2026' };
  expect(() => validateCreateSession(dto)).not.toThrow();
});
```

Jeśli w pliku nie ma helpera `validCompetitionDto()`, dodać go (na wzór istniejących competition-testów w tym pliku): zwraca poprawny `CreateSessionDto` z `format:'COMPETITION'`, `compConfig`, `competitionEntries` i `name:'MP 2026'`.

- [ ] **Step 2: Uruchomić — ma paść**

Run: `pnpm nx test api`
Expected: FAIL (name jeszcze nie walidowane / pole nieznane).

- [ ] **Step 3: DTO + walidacja**

W `climbing.dto.ts`:
- W `CreateSessionDto` dodać pole: `name?: string; // COMPETITION only`.
- W `SessionListItemDto` dodać pole: `name: string | null;`.
- W funkcji `validateCompetition(dto)` na początku dodać:

```ts
if (!dto.name?.trim())
  throw new BadRequestException('COMPETITION session requires name');
```

- [ ] **Step 4: Zapis w serwisie**

W `climbing.service.ts`, w `create(...)` w gałęzi `SessionFormat.COMPETITION`, do obiektu `data` dodać:

```ts
        name: dto.name?.trim() ?? null,
```

(Gałąź HISTOGRAM zostawić bez `name` — domyślnie NULL.)

- [ ] **Step 5: Zwrot w liście**

W `climbing.service.ts`, w mapowaniu wiersza na `SessionListItemDto` (obiekt z `scaleName`, `notes`), dodać:

```ts
      name: s.name ?? null,
```

Uwaga: `findMany` używa `include` (nie `select`), więc skalar `name` dociąga się automatycznie — nie zmieniać `include`.

- [ ] **Step 6: Test serwisu (RED→GREEN)**

W `climbing.service.spec.ts` dodać/rozszerzyć test tworzenia zawodów, asertujący, że `prisma.climbingSession.create` dostaje `data.name === 'MP 2026'` (mock prisma jak w istniejących testach), oraz test list-buildera, że `SessionListItemDto.name` odbija `name` z rekordu (i `null` dla histogramu). Dopasować do istniejącego wzorca mockowania w tym pliku.

- [ ] **Step 7: Uruchomić — ma przejść**

Run: `pnpm nx test api`
Expected: PASS (wszystkie, w tym nowe).

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/app/climbing
git commit -m "feat: require, persist and return competition name (api)"
```

---

### Task 3: Front — pole nazwy w kreatorze (krok 1) + wysyłka

**Files:**
- Modify: `apps/web/src/app/climbing/climbing.service.ts` (`CreateSessionRequest`)
- Modify: `apps/web/src/app/climbing/session-entry/session-entry.ts` (signal, gating, submit, import)
- Modify: `apps/web/src/app/climbing/session-entry/session-entry.html` (pole nazwy, save disabled)
- Test: `apps/web/src/app/climbing/session-entry/session-entry.spec.ts`

**Interfaces:**
- Consumes: `CreateSessionDto.name` kontrakt z Task 2 (pole `name` w POST body).
- Produces: `CreateSessionRequest.name?: string`.

- [ ] **Step 1: Typ front-service**

W `apps/web/src/app/climbing/climbing.service.ts`, w `CreateSessionRequest` dodać:

```ts
  name?: string; // COMPETITION only — required competition name
```

- [ ] **Step 2: Test kreatora (RED)**

W `session-entry.spec.ts` dodać (dopasuj do istniejącego harnessu; `setMode('COMP')` + ustawianie configu jak w testach #13):

```ts
it('blocks leaving step 1 in COMP until a competition name is entered', () => {
  component['setMode']('COMP');
  fixture.detectChanges();
  expect(component['canLeaveStep1']()).toBe(false); // name empty
  component['competitionName'].set('MP 2026');
  expect(component['canLeaveStep1']()).toBe(true);
});

it('sends the competition name in the COMPETITION request', () => {
  // arrange COMP mode + config + a name, drive submit, assert POST body.name === 'MP 2026'
  // (mirror the existing "submit() COMP calls createSession" test; add name assertion)
});
```

- [ ] **Step 3: Uruchomić — ma paść**

Run: `pnpm nx test web`
Expected: FAIL (`competitionName` nie istnieje / brak gatingu).

- [ ] **Step 4: Sygnał + import**

W `session-entry.ts`:
- Dodać import: `import { InputTextModule } from 'primeng/inputtext';` i dopisać `InputTextModule` do tablicy `imports` komponentu.
- Obok `levels` dodać: `protected readonly competitionName = signal('');`
- W `setMode('COMP')`/`setMode('SCALE')` — przy powrocie do SCALE wyczyścić: w `setMode`, gdy `mode==='SCALE'` nie trzeba; przy `COMP` zostawić. (Reset nazwy nie jest wymagany między trybami; „Zapisz" i tak bramkuje.)

- [ ] **Step 5: Gating**

W `session-entry.ts`:
- `canLeaveStep1()` → dla COMP wymagać też nazwy:

```ts
  protected canLeaveStep1(): boolean {
    if (this.mode() === 'COMP') return this.competitionName().trim() !== '';
    return this.model().scaleId !== null;
  }
```

- W `submit()` w gałęzi COMP, do `request` dodać `name: this.competitionName().trim(),`.

- [ ] **Step 6: Szablon — pole nazwy + save disabled**

W `session-entry.html`, w panelu `lh-comp-config` (`@if (mode() === 'COMP')`), JAKO PIERWSZE pole nad „Zony na drodze" dodać:

```html
        <div class="lh-field">
          <span class="lh-field__label">Nazwa zawodów</span>
          <input
            pInputText
            class="lh-session__control"
            [ngModel]="competitionName()"
            (ngModelChange)="competitionName.set($event)"
            placeholder="np. MP 2026, Puchar Krakowa"
            data-testid="competition-name-input"
          />
        </div>
```

W kroku 3, przycisk „Zapisz" — rozszerzyć `[disabled]`, by w COMP blokował pustą nazwę:

```html
        [disabled]="
          (mode() === 'SCALE' && totalAscents() === 0) ||
          (mode() === 'COMP' && competitionName().trim() === '')
        "
```

- [ ] **Step 7: Uruchomić — ma przejść**

Run: `pnpm nx test web`
Expected: PASS.

- [ ] **Step 8: Format + commit**

Run: `pnpm nx format:check --all` (jeśli zgłasza: `pnpm nx format:write`, potem re-check).

```bash
git add apps/web/src/app/climbing/climbing.service.ts apps/web/src/app/climbing/session-entry
git commit -m "feat: competition name field in session wizard (web)"
```

---

### Task 4: Front — nazwa na liście historii

**Files:**
- Modify: `apps/web/src/app/climbing/climbing.service.ts` (`SessionListItem`)
- Modify: `apps/web/src/app/climbing/history/history.html` (wiersz zawodów)
- Test: `apps/web/src/app/climbing/history/history.spec.ts`

**Interfaces:**
- Consumes: `SessionListItemDto.name` z API (Task 2).
- Produces: (brak — końcowy konsument).

- [ ] **Step 1: Typ front-service**

W `apps/web/src/app/climbing/climbing.service.ts`, w `SessionListItem` dodać (obok `scaleName`):

```ts
  name: string | null; // competition name; null for histogram
```

- [ ] **Step 2: Test listy (RED)**

W `history.spec.ts` dodać (dopasuj do istniejącego harnessu, który podaje pozycje listy):

```ts
it('shows the competition name on a COMPETITION row', () => {
  // render a session item with format 'COMPETITION', name 'MP 2026'
  // expect the row tags to contain 'MP 2026' and not the static 'zawody'
});

it('falls back to "zawody" when a competition row has no name', () => {
  // format 'COMPETITION', name null -> expect 'zawody'
});
```

- [ ] **Step 3: Uruchomić — ma paść**

Run: `pnpm nx test web`
Expected: FAIL (`name` nieznane w typie / szablon nie renderuje).

- [ ] **Step 4: Szablon listy**

W `history.html`, zamienić linię metadanych (obecnie `{{ disciplineLabel(s) }} · {{ scaleLabel(s) }} @if (s.format === 'COMPETITION') { · <em>zawody</em> }`) na czyste rozgałęzienie:

```html
            {{ disciplineLabel(s) }} @if (s.format === 'COMPETITION') { ·
            <em>{{ s.name || 'zawody' }}</em>
            } @else { · {{ scaleLabel(s) }} }
```

- [ ] **Step 5: Uruchomić — ma przejść**

Run: `pnpm nx test web`
Expected: PASS.

- [ ] **Step 6: Format + commit**

Run: `pnpm nx format:check --all` (jeśli zgłasza: `pnpm nx format:write`, potem re-check).

```bash
git add apps/web/src/app/climbing/climbing.service.ts apps/web/src/app/climbing/history
git commit -m "feat: show competition name on history list (web)"
```

---

## Kolejność i zależności

- Task 1 → 2 (backend konsumuje kolumnę) → 3, 4 (front konsumuje `name` z DTO/request). Task 3 i 4 dotykają tego samego pliku `climbing.service.ts` (różne interfejsy) — wykonywać sekwencyjnie, bez równoległych implementatorów.
- Po Task 4: pełny quality gate `--all`.
