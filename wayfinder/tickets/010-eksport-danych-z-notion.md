---
id: 010
title: Eksport historycznych treningów wspinaczkowych z Notion
type: task
status: open
assignee:
blocked_by: [002]
---

## Pytanie

Nie ma tu nic do zdecydowania — jest robota, która odblokowuje decyzje. Historia wspinaczkowa z
Notion (tabela „Treningi wspinaczkowe": DATA, CZAS, KCAL\*, kolumny 1–9, Specjalne, Notatki) jest
jedynym realnym zbiorem danych, jaki ten projekt ma. Dopóki leży w Notion, każda rozmowa o modelu
domeny opiera się na wyobrażeniach zamiast na tym, jak Mateusz *naprawdę* notuje treningi.

Zablokowany przez decyzję o modelu sesji, bo dopiero ona mówi, do jakiego kształtu to eksportujemy.

Do zrobienia:

- Wyciągnąć **wszystkie** wiersze (przez Notion MCP albo eksport CSV z UI — uwaga na rate limity,
  które ugryzły przy wytyczaniu mapy).
- Zapisać surowy zrzut do `docs/data/notion-climbing-export.csv` w repo.
- Opisać, co realnie widać w danych: ile sesji, w jakim okresie, rozkład trudności, jak często
  używane jest „Specjalne", czy „Notatki" niosą strukturę, która powinna być polem, jak wygląda
  format „CZAS" (bo jest tekstem, nie liczbą).

Odpowiedź zapisuje te fakty — kolejne tickety (migracja, walidacja modelu, seed bazy) na nich stoją.
