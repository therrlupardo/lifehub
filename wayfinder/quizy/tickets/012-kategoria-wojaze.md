---
id: 012
title: Kategoria — Wojaże (historia transferów / prowadzonych drużyn)
type: grilling
status: open
assignee:
blocked_by: [003, 005]
---

## Pytanie

Jak wygląda **kontrakt typu „Wojaże"** — odgadywanie piłkarza po jego historii transferów albo
trenera po prowadzonych klubach i reprezentacjach.

Ten typ jest **najmocniej zależny od jakości danych**, dlatego czeka na
[import](005-import-i-aktualizacja-danych.md), a nie tylko na research.

Cztery rzeczy do rozstrzygnięcia:

1. **Widok hosta** — oś czasu / lista pozycji: klub, rok, kwota transferu. Jak pokazujemy pozycje
   **ocenzurowane** (utrudnienie). Czy oś jest odsłaniana stopniowo, czy cała naraz.
2. **Widok uczestnika** — autocomplete piłkarza/trenera. Czy uczestnik widzi listę u siebie.
3. **Kształt odpowiedzi** — `playerId` / `coachId`. Czy jest coś poza tym (np. odgadnięcie
   ocenzurowanego klubu jako osobne punkty).
4. **Punktacja** — ryczałt czy malejąco przy stopniowym odsłanianiu.

Plus:

- **Konfiguracja pytania** — autor wybiera piłkarza, a lista transferów **generuje się z danych**;
  autor tylko decyduje, które pozycje ocenzurować i czy dodać/usunąć wiersze. Co, gdy dane są
  niekompletne lub błędne — czy autor może je nadpisać lokalnie w pytaniu.
- **Kwoty transferów** — czy w ogóle są w wybranym źródle. Jeśli nie, jak wygląda ten format bez nich.
- **Trenerzy** — czy dane o nich w ogóle są; jeśli nie, czy typ ogranicza się do piłkarzy.

## Odpowiedź
