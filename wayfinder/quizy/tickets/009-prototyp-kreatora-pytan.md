---
id: 009
title: Prototyp — kreator pytania i biblioteka
type: prototype
status: open
assignee:
blocked_by: [003]
---

## Pytanie

Jak wygląda i zachowuje się **kreator pytania** w lifehubie oraz przeglądanie biblioteki?

To potrzeba nr 1 z wejścia („budowanie bazy pytań"), więc kształt musi być konkretny, nie opisany.

Do sprawdzenia prototypem:

- **Wybór typu → formularz.** Czy formularz jest generowany ze schematu typu, czy pisany ręcznie
  per typ. Jak wygląda przejście, gdy typy różnią się drastycznie (jedno pole tekstowe vs siatka 5×5).
- **Autocomplete piłkarza** — jak prezentujemy pozycję na liście, żeby dało się rozróżnić dwóch
  Ronaldów: imię i nazwisko, pseudonim, rok urodzenia, narodowość (herb/flaga?). Ile pozycji naraz
  (~20), co przy zerowym wyniku.
- **Wybór kategorii/warunku** — jak autor składa warunek z katalogu (klub, kraj, trofeum, kolega
  z drużyny, trener) bez pisania zapytań.
- **Feedback solvera** — gdzie i jak pokazujemy „to pole ma 0 rozwiązań" / „847 rozwiązań, za łatwe".
  To ma być widoczne **w trakcie** układania, nie po zapisaniu.
- **Biblioteka** — lista pytań, filtrowanie, podgląd. Jak autor widzi, że pytanie było już użyte.
- **Składanie quizu** — przeciąganie pytań z biblioteki w kolejność.

Prototyp przez `/prototype` (wariant UI, kilka radykalnie różnych wersji do porównania).
Artefakt linkowany stąd, nie wklejany.

## Odpowiedź
