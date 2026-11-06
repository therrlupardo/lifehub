---
id: 008
title: Kategoria — Kółko i krzyżyk (siatka kategorii)
type: grilling
status: open
assignee:
blocked_by: [003, 006]
---

## Pytanie

Jak wygląda **kontrakt typu „Kółko i krzyżyk"** — flagowego formatu i najostrzejszego testu rdzenia
(wymusza zapytania relacyjne, tryb naprzemienny i punktację układu).

Cztery rzeczy do rozstrzygnięcia:

1. **Widok hosta** — siatka 3×3 / 4×4 / 5×5 z kategoriami na wierszach i kolumnach, na dużym
   ekranie. Jak pokazujemy pola zajęte, przez kogo, i czy nazwisko zostaje widoczne. Jak oznaczamy
   linie premiowane.
2. **Widok uczestnika** — wybór pola + autocomplete piłkarza. Czy uczestnik widzi siatkę na telefonie
   (mini-mapa), czy tylko „twoje pole: Milan × Real". Jak wygląda ekran czekania na swoją turę.
3. **Kształt odpowiedzi** — para (pole, `playerId`). Czy ten sam piłkarz może być użyty dwa razy
   na planszy. Co się dzieje przy złej odpowiedzi: pole wraca do puli, przepada, czy przechodzi
   do następnego gracza.
4. **Punktacja** — punkt za pole **plus bonus za trzy w rzędzie**. Jak liczymy linie przy 4×4 i 5×5
   (trzy w rzędzie czy cała linia?), czy skos się liczy, czy waga pojedynczego pola jest ustawiana
   przy tworzeniu pytania (furtka „trudniejsze pole = więcej punktów").

Plus:

- **Konfiguracja pytania** — rozmiar siatki, warunek per wiersz i kolumna (z katalogu
  [ticketu 006](006-silnik-warunkow-i-solver.md)), walidacja solverem przed zapisaniem pytania.
- **Tryb tury** — naprzemienny. Czy plansza kończy się po wypełnieniu, po rundzie, czy po czasie.
- Czy ten format działa też w trybie równoległym (wszyscy wypełniają własną kopię siatki) —
  i czy w ogóle go chcemy.
- **Kategoria „jego trenerem był X" nie stoi na danych.**
  [Research źródeł](001-zrodlo-danych-pilkarskich.md) pokazał, że Wikidata ma 70 578 stwierdzeń
  o prowadzeniu drużyny, ale datami opatrzone jest tylko 14 451 (20 %), a zrzut Transfermarktu
  nie ma trenerów w ogóle — bez dat nie policzymy przecięcia okresów „trener prowadził klub"
  i „piłkarz był w klubie". Decyzja: wyciąć tę kategorię, czy ręcznie zasilić wąską listę
  znanych trenerów.

## Odpowiedź
