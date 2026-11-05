---
id: 008
title: Opłaty cykliczne i wydatki stałe
type: grilling
status: open
assignee:
github: #82
blocked_by: [003, 007]
---

## Pytanie

Jak wykrywamy i modelujemy **opłaty cykliczne**, a w nich **wydatki stałe**?

Wymagania z wejścia: cykle inne niż miesięczny (np. roczna licencja JetBrains), kwoty zmienne
w czasie (czynsz, energia) — i to też ma być wykryte. Wydatek stały to szczególny przypadek opłaty
cyklicznej; suma wydatków stałych to koszt życia minimum.

Do rozstrzygnięcia:

- Wykrywanie: automatyczna propozycja (ten sam kontrahent w stałym rytmie) potwierdzana przez
  użytkownika vs ręczne oznaczanie. Ile wystąpień potrzeba, przy starcie bez historii (roczna
  opłata wykryje się dopiero po roku — czy dopuszczamy ręczne zgłoszenie od razu?).
- Tolerancja kwoty i daty (czynsz rośnie, płatność przesuwa się o kilka dni).
- Kiedy opłata „wygasła” (rezygnacja z subskrypcji) i jak to widać.
- Opłata cykliczna z regularnym zwrotem (część streamingu wraca co miesiąc od drugiej osoby) —
  liczymy brutto czy netto?
- Jak roczna opłata wchodzi do kosztu życia minimum (1/12 miesięcznie?).

## Odpowiedź
