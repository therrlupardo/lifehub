# Wayfinder — lokalny tracker

Mapa i jej tickety żyją w plikach markdown, bo repo nie ma jeszcze zdalnego trackera.
Jeśli projekt trafi na GitHuba, całość da się przenieść 1:1 na Issues (mapa = issue z etykietą
`wayfinder:map`, tickety = jej child issues).

## Struktura

Każda mapa to katalog z własnym `MAP.md` i własnym `tickets/`; numeracja ticketów jest lokalna
dla mapy. Mapa planu analitycznego lifehuba leży historycznie w korzeniu.

- `MAP.md` + `tickets/` — **plan analityczny lifehuba** (domknięta).
- `quizy/MAP.md` + `quizy/tickets/` — **quizy piłkarskie** (wytyczona 2026-07-26).
- `finanse/MAP.md` + `finanse/tickets/` — **finanse** (wytyczona 2026-11-04).

W obrębie mapy:

- `MAP.md` — cel, notatki, decyzje, mgła wojny, poza zakresem. Ładowana raz na sesję.
- `tickets/NNN-slug.md` — pojedynczy ticket. Nazwa pliku nadaje id (`NNN`).

## Ticket

Frontmatter niesie stan; ciało niesie pytanie i (po rozwiązaniu) odpowiedź.

```markdown
---
id: 003
title: <tytuł — to nim odnosimy się do ticketu, nie numerem>
type: research | prototype | grilling | task
status: open | closed
assignee: <kto go zajął; puste = nikt>
blocked_by: [001, 002]
---

## Pytanie
...

## Odpowiedź
<dopisywana przy zamknięciu>
```

## Operacje

- **Frontier** (co można wziąć teraz): tickety `status: open`, bez `assignee`, których wszystkie
  `blocked_by` są `closed`.
- **Zajęcie ticketu**: wpisz `assignee` *zanim* zaczniesz pracę — inaczej druga sesja weźmie to samo.
- **Zamknięcie**: dopisz `## Odpowiedź`, ustaw `status: closed`, dodaj linijkę do „Decyzje" w `MAP.md`.
- **Assety** (dokumenty, prototypy) trafiają do `docs/` i są linkowane z ticketu, nie wklejane.
