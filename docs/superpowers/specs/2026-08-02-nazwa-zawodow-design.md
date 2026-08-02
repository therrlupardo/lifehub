# Design — Nazwa zawodów na liście historii

## Cel

Umożliwić wpisanie **nazwy zawodów** przy tworzeniu sesji w trybie Zawody
(`COMPETITION`) i wyświetlić ją od razu na liście „Historia wspinania". Dziś wiersz
zawodów pokazuje statyczne „· *zawody*"; po zmianie pokazuje nazwę (np. „Boulder ·
*MP 2026*").

Zakres: nazwa dotyczy **wyłącznie** sesji `COMPETITION`. Sesje treningowe
(`HISTOGRAM`) mają `name = NULL` i nie zmieniają się. Backend i front w **jednym**
branchu / PR (off `main`).

## Decyzje (rozstrzygnięte z użytkownikiem)

- **Zapis:** dedykowana, nullable kolumna `name` na `ClimbingSession` (nie w JSON
  `compConfig`) — czysto i odpytywalnie.
- **Miejsce w UI:** krok 1 kreatora, panel Formatu (na górze, nad zonami) — nazwa to
  część konfiguracji startu.
- **Wymagalność:** nazwa **wymagana** dla zawodów. „Dalej" z kroku 1 zablokowane bez
  nazwy (egzekwowane u źródła); „Zapisz" w COMP też zablokowane bez nazwy
  (zabezpieczenie na skok przez taby kroków).

## Zmiany w stosie

### 1. Model danych (`libs/database`)

- `schema.prisma` → `ClimbingSession`: dodać `name String?` (nullable; komentarz:
  nazwa zawodów, NULL dla HISTOGRAM).
- Migracja `add_session_name` (`prisma migrate`), regeneracja klienta Prisma.

### 2. Backend (`apps/api/src/app/climbing`)

- `climbing.dto.ts`:
  - `CreateSessionDto`: dodać `name?: string`.
  - `SessionListItemDto`: dodać `name: string | null`.
  - `validateCompetition(dto)`: wymagać niepustego `dto.name?.trim()` → inaczej
    `BadRequestException('COMPETITION session requires name')`.
  - `validateHistogram`: bez zmian (name ignorowane; front nie wysyła).
- `climbing.service.ts`:
  - Zapis sesji COMPETITION: `name: dto.name?.trim()`. HISTOGRAM: `name: null`
    (lub pominięte).
  - List-builder: `select { name: true }` na sesji; w mapowaniu `name: s.name ?? null`.

### 3. Front-service (`apps/web/src/app/climbing/climbing.service.ts`)

- `CreateSessionRequest`: dodać `name?: string`.
- `SessionListItem`: dodać `name: string | null`.

### 4. Kreator (`apps/web/src/app/climbing/session-entry`)

- Nowy sygnał `competitionName = signal('')` (obok `mode`/`config`/`levels`).
- Krok 1, panel formatu (`lh-comp-config`): pole „Nazwa zawodów" (PrimeNG inputtext,
  `[(ngModel)]`/handler → `competitionName`) na górze, nad „Zony na drodze".
  `data-testid="competition-name-input"`.
- `canLeaveStep1()` w COMP: `positionCount ≥ 1 && competitionName().trim() !== ''`.
- Przycisk „Zapisz" w COMP: `[disabled]` gdy `competitionName().trim() === ''`.
- `submit()` COMP: dodać `name: competitionName().trim()` do requestu.
- Reset po zapisie/zmianie trybu: `competitionName` czyszczone tam gdzie `levels`
  (spójnie z istniejącym resetem stanu zawodów).

### 5. Lista historii (`apps/web/src/app/climbing/history/history.html`)

- Wiersz zawodów: zamiast statycznego „· *zawody*" pokazać
  „· *{{ s.name || 'zawody' }}*" (fallback `zawody` dla ewentualnych starych rekordów
  bez nazwy). Reszta wiersza (dyscyplina, histogram, metadane) bez zmian.

## Testy

- **Backend (dto spec):** `validateCreateSession` odrzuca COMPETITION bez `name`
  (pusty/whitespace) i akceptuje z nazwą; HISTOGRAM bez zmian.
- **Backend (service spec):** create zapisuje `name` dla COMPETITION; list-builder
  zwraca `name` w `SessionListItemDto` (i `null` dla histogramu).
- **Front (session-entry spec):** pole nazwy widoczne w COMP; `canLeaveStep1()` false
  bez nazwy, true z nazwą + positionCount≥1; „Zapisz" disabled bez nazwy; `submit()`
  COMP wysyła `name`.
- **Front (history spec):** wiersz COMPETITION renderuje `s.name`; fallback `zawody`
  gdy `name` null.

## Poza zakresem

- Edycja nazwy istniejącej sesji (brak ekranu edycji sesji w ogóle).
- Nazwa dla sesji treningowych.
- Wyszukiwanie/filtrowanie po nazwie.
