---
id: 010
title: Eksport historycznych treningów wspinaczkowych z Notion
type: task
status: closed
assignee: mateusz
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

## Odpowiedź

**Rozstrzygnięte inaczej, niż zakładało pytanie: snapshotu CSV nie robimy.** Tabela żyje — 2–3
nowe wpisy tygodniowo — więc zrzut zestarzałby się natychmiast, a bez działającego modułu
wspinaczkowego i tak nie ma go czym skonsumować. Eksport wykonuje się dopiero przy migracji,
w ramach implementacji. Wartość tego ticketu — „przestać opierać rozmowę o modelu na
wyobrażeniach" — zrealizowana inaczej: pełny przegląd danych **na żywo** przez Notion MCP
(2026-07-14). Poniższe fakty są trwałe (historia się nie zmienia, dochodzą tylko nowe wiersze).

**Dostęp techniczny (dla migracji):** baza „Treningi wspinaczkowe", data source
`collection://31b67f5c-4792-8031-8eb3-000b5c5d298a`. Notion MCP czyta ją SQL-em
(`SELECT * FROM "collection://…" ORDER BY "date:DATA:start"`), stronicowanie LIMIT/OFFSET
po ~90 wierszy działa bez problemów z rate limitami (3 zapytania wystarczyły na całość).
Uwaga na parser: cytowane numeryczne nazwy kolumn (`"1"`…`"9"`) wywalają zapytanie — tylko
`SELECT *`.

**Co realnie jest w danych (stan 2026-07-14: 272 sesje, 2023-08-19 → 2026-07-13):**

- **Wolumen i rytm:** 2023: 29, 2024: 78, 2025: 109, 2026 (do 13.07): 56. Średnio ~1.8
  sesji/tydz., w 2026 stabilnie 2–3/tydz.
- **Rozkład trudności:** środek ciężkości na 3–5; 7 pojawia się regularnie od 2025, **8 i 9
  nigdy** (kolumny martwe, ale skala sięga wyżej niż obecny poziom — zostawić). Od ~2025-09
  treningi objętościowe dają pojedyncze kratki po 16/22/24/29 przejść — count musi znosić
  duże wartości.
- **„Specjalne" gra dwie role:** (a) przejścia bez wyceny na macierzystej ściance,
  (b) **całe sesje zawodów / obcych ścianek**, gdzie histogram 1–9 jest pusty, a wynik ląduje
  w Specjalne + notatce (Murallove, Ganba Ganba, WLB, MOOD/AVATAR w Krakowie). Krytyczny
  przypadek: **2025-12-13, Specjalne = 22.5** („22 topy, 1 zona" — zona zapisana jako 0.5).
  Model 002 zakłada `count` całkowity — migracja musi to jakoś rozstrzygnąć (fakt do
  walidacji modelu, nie do reopeningu 002 teraz).
- **Sesje linowe w tej samej tabeli:** 2025-11-08 („lina automatyczna… 4B, 5A, 3x 5B, 6a")
  i 2026-04-04 („Mono… 13 dróg") — histogram pusty, drogi w notatce/Specjalne. Potwierdza
  pole `discipline` z modelu 002; przy migracji trzeba je będzie nadać ręcznie po notatkach.
- **CZAS jest tekstem i bywa zepsuty:** format `H:MM:SS`, ale trafia się `01:37:00`
  (wiodące zero) i `2:0:14` (uszkodzony, 2026-04-27). Okrągłe czasy (`2:00:00`, `1:00:00`,
  `1:30:00`) to szacunki, gdy zegarek zawiódł — notatki to potwierdzają.
- **KCAL = 0 znaczy „brak pomiaru", nie zero:** ~8 sesji z 0 kcal, zawsze z notatką o awarii
  zegarka. Przy migracji 0 → NULL.
- **Null vs 0 jest niespójne:** wiersze zaimportowane hurtowo (createdTime 2026-03-06) mają
  jawne zera we wszystkich kratkach; wpisy robione na bieżąco od 2026-03-09 zostawiają puste
  (null). Semantycznie to samo; przy migracji 0 i NULL w kratkach histogramu traktować
  identycznie (brak wpisu = brak przejść).
- **Notatki niosą powtarzalną strukturę:** typ treningu („Sekcja z Krisem/Dawidem/…" vs
  „Wolny trening"), partnerzy, ścianka (gdy inna niż macierzysta), projektowane kolory
  (emoji 🟩🟣🟠🩷), kontuzje, awarie sprzętu. Regularność jest, ale nie na tyle, by opłacało
  się parsować — kandydat co najwyżej na przyszłe pola wpisywane ręcznie, historia zostaje
  tekstem.
- **Skala ścianki zmieniła się w czasie:** histogram 1–9 to mapowanie kolorów macierzystej
  ścianki; ~2026-03 ścianka wprowadziła nową skalę (notatki: „nowa skala", projektowanie
  „6,7" liczbowo, „założyłem że 5=🟩"). Porównywalność kratek między epokami jest umowna —
  fakt do zapamiętania przy celach liczonych po trudności.
- **Name (title) jest zawsze puste** — tabela nie ma tytułów wierszy, tożsamością sesji jest
  data. Duplikatów dat nie widać.
