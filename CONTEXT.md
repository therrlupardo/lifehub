# CONTEXT — lifehub

Dokument kontekstu projektu: reguły i decyzje, które muszą przetrwać między sesjami.

## Quality gate — przed każdym oddaniem kodu

Przed **każdym** oddaniem kodu (commit na oddawany branch, push, utworzenie/aktualizacja PR, przekazanie pracy dalej) należy lokalnie przepuścić **cały** quality gate z CI/CD i **bez jego przejścia nigdy nie oddawać kodu dalej**. Gate musi przejść na **całym projekcie** (`--all`), nie tylko na `affected`.

Kolejno:

1. `pnpm nx run-many -t lint test build typecheck --all`
2. `pnpm nx format:check --all` — jeśli zgłasza pliki: `pnpm nx format:write`, a potem ponownie `pnpm nx format:check --all`

Wszystko musi być zielone. Źródło prawdy to `.github/workflows/ci.yml` (job `quality-gate`) — jeśli gate w CI się zmieni, ta lista idzie za nim.

## Language — wspinaczka

### Sesja i tryby

**Sesja**:
Jeden wpis treningu lub startu, tworzony **po** wydarzeniu (data z realną godziną, nigdy wyzerowaną).

**Tryb**:
Rodzaj sesji wybierany w kroku 1. **Trening** (format `HISTOGRAM`, liczniki przejść per stopień skali) albo **Zawody** (format `COMPETITION`, wynik per droga).
_Avoid_: typ sesji.

**Format** (zawodów):
Konfiguracja sesji zawodów generująca listę dróg: liczba zon na drodze (1–2), czy liczymy flashe, liczba dróg (`positionCount`).

### Zawody

**Droga**:
Pojedynczy bulder w sesji zawodów — byt, który się laznie. W UI mówimy „drogi".
_Avoid_: problem, pozycja (to numer, nie byt).

**Pozycja**:
Numer porządkowy drogi (1..N); atrybut drogi, pole `position`. Nie mylić z Drogą (bytem).

**Poziom**:
Jeden osiągnięty szczebel Drabinki dla danej drogi (0 = nic). Wynik drogi to **poziom**, nie zestaw niezależnych checkboxów — dane w bazie są zawsze spójne z Drabinką.

**Drabinka**:
Uporządkowany, zależny ciąg szczebli wyniku: `nic < zona [< zona 2] < top [< flash]` (skład zależny od Formatu, bo zona 2 i flash są opcjonalne). Zona 2 zawiera zonę 1, top zawiera zony, flash zawiera top — dlatego wynik to jeden poziom, a kaskada jest egzekwowana w UI (stan niespójny, np. top bez zon, jest niewyrażalny).

**Szczebel**:
Jeden stopień Drabinki (Zona, Zona 2, Top, Flash).

**Top**:
Ukończenie drogi. Top liczy się do `climbing.ascents` (przejść) bez stopnia trudności.

## Relationships

- Jedna **Sesja** w trybie **Zawody** ma jeden **Format** i N **Dróg** (`positionCount`).
- Każda **Droga** ma jedną **Pozycję** (numer) i jeden **Poziom** na **Drabince**.
- **Poziom** wylicza się jednoznacznie na `CompetitionEntry(position, zonesReached, top, flash)` — i odwrotnie.

## Example dialogue

> **Dev:** „Zawodnik zrobił zonę 2 na drodze 5, ale nie topa — jak to zapisujemy?"
> **Domain expert:** „Wynik drogi 5 to **poziom** «zona 2» na **Drabince**. Z niego wyliczasz `zonesReached: 2, top: false, flash: false`. Nie ma osobnego checkboxa — poziom pilnuje, że top bez zon jest niewyrażalny."
