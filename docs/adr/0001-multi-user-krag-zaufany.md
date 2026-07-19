# ADR 0001 — Multi-user jako „krąg zaufany": fundament własności wcześnie, moduł kont po MVP

- **Status:** Zaakceptowany
- **Data:** 2026-07-19
- **Kontekst realizacyjny:** issue #34 (fundament własności / `userId`), epik #28 (moduł kont)

## Kontekst

lifehub jest w założeniu **aplikacją dla jednego użytkownika** (Mateusz), self-hostowaną, bez
onboardingu, RODO, sklepów z apkami czy multi-tenancy. Uwierzytelnianie w MVP to jedno hasło
(`APP_PASSWORD`) wymieniane na długożyjący, podpisany JWT w httpOnly cookie — bez rejestru userów,
rejestracji i resetu (patrz istniejący moduł auth z issue #3).

Pojawia się jednak realistyczny scenariusz przyszły: udostępnienie aplikacji **wąskiemu, zaufanemu
kręgowi** (partnerka, rodzina, znajomi) — nie publiczny SaaS, lecz kilka kont osób, którym i tak się
ufa. Gdyby dodać konta *po* zbudowaniu modułów, każda tabela z danymi użytkownika wymagałaby wtedy
`ALTER TABLE` + backfill + przepisania każdego zapytania o filtr właściciela. To najdroższy możliwy
moment na retrofit.

Napięcie do rozstrzygnięcia: **nie budować multi-user teraz** (YAGNI, jeden użytkownik), a jednocześnie
**nie zamykać sobie drogi** do taniego dodania kont później.

## Decyzja

Rozdzielamy multi-user na dwie połowy i wpinamy tylko pierwszą, póki schemat Prisma jest praktycznie
pusty i retrofit kosztuje zero:

### 1. Fundament własności — TERAZ (issue #34)

- Model `User` z jednym wierszem **ownera**, provisionowanym idempotentnie przy starcie API
  (`OwnerService`). Pole `passwordHash` istnieje jako nullowalny slot na przyszłe poświadczenia, ale w
  MVP pozostaje nieużywane — hasłem ownera jest env-`APP_PASSWORD`.
- JWT niesie **realne `owner.id`** w `sub` (nie literał `'owner'`), więc token od początku identyfikuje
  konkretnego użytkownika.
- Globalny guard dekoduje token i dokleja `req.user = { id }`; handlery/repozytoria mają `userId`
  zalogowanego przez dekorator `@CurrentUser()`.
- **Konwencja izolacji** obowiązująca każdy model od Etapu 1 (udokumentowana też w
  `libs/database/README.md`).

### 2. Moduł kont — PO MVP, warunkowo (epik #28)

Druga połowa — poświadczenia per user (własne hasła/hashe zamiast wspólnego env-hasła) oraz
zaproszenia do kręgu — jest **wyzwalana chęcią udostępnienia**, nie kolejnością prac. Dopóki użytkownik
jest jeden, env-hasło ownera wystarcza. Fundament z punktu 1 sprawia, że dodanie kont to praca w module
auth, a nie migracja całej bazy.

## Granica własności (reguła wiążąca wszystkie modele)

**Zasada:** definicje / treść autorska = **globalne**; zdarzenia / pomiary / cele = **per-user**.

- **Globalne (bez `userId`):** `GradeScale`, `Exercise`, `Routine` / `RoutineItem`, `Book`, `Recipe`,
  produkty Open Food Facts. To współdzielona biblioteka treści — ta sama dla każdego w kręgu.
- **Per-user (`userId` NOT NULL):** `Goal`, `ClimbingSession` / `SessionEntry` / `CompetitionEntry`,
  sesja rozciągania, `Reading`, `DiaryEntry`, `BodyMeasurement`, `Activity`, `ReminderRule`,
  `manual_entries`. To osobiste zdarzenia, pomiary i cele — nigdy nie mieszają się między userami.

**Wzorzec repozytorium:** repozytoria modeli per-user filtrują `where: { userId }`, gdzie `userId`
pochodzi z `@CurrentUser()`. Modele globalne czyta się bez tego filtra.

## Konsekwencje

**Pozytywne**
- Dodanie kont później nie dotyka schematu danych ani zapytań modułów — tylko warstwy auth (#28).
- Od pierwszego modelu per-user w Etapie 1 izolacja jest wpięta „za darmo": jeden wzorzec, jeden
  dekorator, jasna reguła global-vs-per-user.
- Zero kosztu YAGNI: nie budujemy rejestracji, zaproszeń ani UI kont, dopóki nie ma drugiego użytkownika.

**Negatywne / do zaakceptowania**
- Każdy nowy model wymaga świadomej decyzji „globalny czy per-user?" — koszt dyscypliny, mitygowany tą
  regułą i dokumentacją.
- W MVP `owner` jest wymuszany konwencją w `OwnerService` (idempotentny `findFirst → create`), bez
  DB-owego constraintu singletona; przy wielu instancjach startujących równolegle teoretycznie możliwy
  wyścig. Akceptowalne dla jednoprocesowego self-hostu; do wzmocnienia, jeśli kiedyś wejdzie deploy
  wieloinstancyjny.
- `passwordHash` stoi pusty do #28 — martwy slot, świadomie zostawiony dla taniej ewolucji.

## Alternatywy odrzucone

- **Pełny multi-user od razu** (rejestracja, hasła per user, zaproszenia): łamie YAGNI, buduje UI i
  przepływy dla nieistniejących użytkowników.
- **Zero śladu własności w MVP** (dane bez `userId`, konta dopisane później): przenosi cały koszt na
  najdroższy moment — ALTER + backfill + przepisanie zapytań na wszystkich tabelach.
- **Publiczny multi-tenant SaaS:** poza intencją produktu (osobista apka / krąg zaufany), wnosi RODO,
  onboarding, izolację najemców — nieuzasadniony ciężar.
