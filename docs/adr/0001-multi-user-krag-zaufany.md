# ADR 0001 — Multi-user jako krąg zaufany, z fundamentem własności wpiętym wcześnie

- Status: przyjęty
- Data: 2026-07-18
- Kontekst wyjściowy: epik [#28](https://github.com/therrlupardo/lifehub/issues/28)

## Kontekst

Cały plan analityczny lifehub ([wayfinder/MAP.md](../../wayfinder/MAP.md)) stał na twardym
założeniu wejściowym **„jeden użytkownik — bez multi-tenancy, onboardingu, RODO, ról"**. Mateusz
zdecydował, że chce móc **opcjonalnie udostępnić aplikację** innej osobie. To zdejmuje owo
założenie, a skutki są przekrojowe: własność każdego bytu użytkownikowego, izolacja danych,
ewolucja auth z hasła w env, migracja istniejących danych.

Kluczowe napięcia:
- Kryterium MVP jest brutalne: „wersja, która nie zastąpi Notion i Bend w *codziennym* użyciu
  Mateusza, jest martwa". Moduł kont nie dokłada nic do codziennego użycia Mateusza.
- Ale `userId` na każdym bycie jest przekrojowy — dorobiony późno wymusza retrofit (ALTER +
  backfill + przepisanie każdego zapytania) na wszystkich tabelach.

## Decyzja

### 1. Sufit ambicji: krąg zaufany (nowe twarde założenie)

Multi-user oznacza **1–5 znanych osób, wyłącznie na zaproszenie**. Zastępuje „jeden użytkownik"
jako założenie wejściowe, ale dziedziczy jego oszczędność: **RODO/GDPR, otwarta rejestracja,
onboarding, role ponad owner/user — pozostają poza zakresem**. Wracają dopiero, gdyby przerysować
cel na produkt publiczny (osobny wysiłek).

### 2. Izolacja danych: `userId` + filtr w warstwie zapytań

Każdy byt per-user dostaje `userId` (FK, NOT NULL). Guard NestJS wstrzykuje `userId` zalogowanego,
wspólne repozytoria filtrują `where { userId }`. **Bez** Postgres RLS i **bez** schematów per-user —
przesada dla tej skali; RLS dodatkowo źle współpracuje z Prisma.

### 3. Timing: rozszczep — fundament wcześnie, moduł kont po MVP

Epik #28 rozpada się na dwie rzeczy o różnej naturze:

- **A. Fundament własności** — model `User` z zaseedowanym `owner`, guard rozwiązujący się do
  `owner.id`, `userId` na każdym bycie per-user od **Etapu 1**, konwencja izolacji w zapytaniach.
  Wpięte wcześnie, gdy schemat jest jeszcze pusty → koszt ≈ 0, **zero retrofitu**. Nie jest
  osobnym milestonem — to constraint na sposób budowy każdego modułu.
- **B. Moduł kont** — realne poświadczenia per user (argon2) zamiast hasła w env, zaproszenia,
  login per user. **Wychodzi z MVP** do milestonu po MVP; ląduje, gdy Mateusz realnie zechce kogoś
  zaprosić. „Migracja danych do konta owner" z #28 **znika** — dane od Etapu 1 mają `userId=owner`
  od startu.

Etap 2.5 (w MVP, przed książkami) zostaje **rozpuszczony**: fundament wsiąka w Etap 0/1, moduł
kont przesuwa się za MVP.

### 4. Granica własności: katalog globalny vs dane per-user

- **Globalne (wspólny katalog, bez `userId`):** `GradeScale`, `Exercise`, `Routine` + `RoutineItem`,
  `Book` (metadane), `Recipe`, produkty Open Food Facts. Treść autorska (własna skala, ćwiczenie,
  rutyna, przepis) trafia do wspólnego katalogu — widzi ją cały krąg.
- **Per-user (`userId` NOT NULL):** `Goal`, `ClimbingSession`/`SessionEntry`/`CompetitionEntry`,
  sesja rozciągania (wykonanie rutyny), `Reading` (status przeczytania), `DiaryEntry`,
  `BodyMeasurement`, `Activity`, `ReminderRule`, `manual_entries`.

Zasada: **definicje/treść autorska = globalne; zdarzenia/pomiary/cele = per-user.** To świadomie
rewiduje wcześniejsze „skale użytkownika" (ticket 017) i „Mateusz opisze ćwiczenia sam" — teraz to
wspólny katalog, nie prywatne warianty. Kręgosłup celów liczy postęp w obrębie `userId` właściciela.

## Konsekwencje

- Model `User` i konwencja `userId` wchodzą już w Etapie 0/1 — patrz issue fundamentu w Etapie 0.
- Auth z #3 (`sub: 'owner'`, hasło z env) pozostaje na czas MVP, ale `sub` niesie realne `owner.id`,
  a guard dołącza `req.user`; env-hasło to hasło ownera do czasu modułu B.
- Moduł kont (B) jest doprecyzowany dopiero przy budowie (zaproszenia link+token, reset pominięty,
  role płasko owner/user) — świadoma mgła, nie blokuje MVP.
- Gdyby ambicja urosła do produktu publicznego (RODO, otwarta rejestracja) — to przerysowanie celu
  i nowy wysiłek, nie kontynuacja tego.
