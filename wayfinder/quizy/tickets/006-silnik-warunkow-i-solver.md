---
id: 006
title: Silnik warunków i solver — język warunków, weryfikacja i liczenie rozwiązań
type: grilling
status: open
assignee:
blocked_by: [001, 003]
---

## Pytanie

Jak wyrażamy **warunek, który musi spełnić piłkarz**, i jak ten sam mechanizm obsługuje jednocześnie
weryfikację odpowiedzi oraz solver planszy?

Kluczowa obserwacja z wytyczania mapy: *„czy ten piłkarz spełnia warunek"* i *„ilu piłkarzy spełnia
warunek"* to **to samo zapytanie** — raz z filtrem po `playerId`, raz z `COUNT`. Jeden silnik, dwa
zastosowania.

Do rozstrzygnięcia:

- **Katalog warunków.** Z Twoich formatów: grał w klubie X, pochodzi z kraju X, zdobył trofeum X,
  grał w jednej drużynie z piłkarzem X, jego trenerem był X. Co jeszcze? Które z nich wymagają
  danych, których [research](001-zrodlo-danych-pilkarskich.md) może nie dostarczyć.
- **Reprezentacja warunku.** Struktura danych zapisywana w konfiguracji pytania (typ + parametry),
  tłumaczona na SQL — czy coś ogólniejszego. Nie budujemy generycznego języka zapytań: katalog jest
  zamknięty i rozszerzany kodem.
- **Warunki złożone.** Czy potrzebne jest AND/OR/NOT wewnątrz jednej kategorii (*„grał w Milanie
  LUB Interze"*), czy wystarczą warunki proste. Kółko i krzyżyk i tak robi AND z wiersza i kolumny.
- **Solver** — dla planszy kółka i krzyżyka: policz rozwiązania każdego pola, oznacz pola z zerem
  (plansza zepsuta) i pola z setkami rozwiązań (za łatwe). Jak szybko to musi liczyć, żeby kreator
  był używalny przy siatce 5×5 (25 zapytań).
- **Wypełnianie pomocnicze** — czy autor widzi *przykładowe* rozwiązania pola, czy tylko liczbę.
  I czy host w trakcie gry może podejrzeć poprawne odpowiedzi.
- **Granice.** Warunki niewyrażalne w danych (*„zagrał w finale przegranym po karnych"*) — czy
  istnieje furtka na warunek ręczny, gdzie autor sam podaje pulę piłkarzy.

Generator plansz (system sam dobiera kategorie) jest **poza zakresem** — ten ticket kończy się
na walidacji i liczeniu.

## Odpowiedź
