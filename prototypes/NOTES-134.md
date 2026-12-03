# Prototyp 134 — Wojaże

PROTOTYP (do wyrzucenia). Ticket: Prototyp Wojaży (#134).

Pytanie: jak pokazać historię klubów z zakrytym nazwiskiem i jaki kształt danych tego potrzebuje.

Uruchomienie: otwórz `134-wojaze.html` (albo `python3 -m http.server` w tym katalogu). Pasek na dole: układ, lata, kwoty, wypożyczenia, odpowiedź, ◀ ▶ piłkarz. Klawisze 1–3 = układ, strzałki = pytanie → odpowiedź → następny.

Werdykt:
- Układ: kafle klubów ze strzałkami (tabela i oś czasu odrzucone).
- Lata pobytu pod nazwą klubu — tak.
- Kwoty — nie pokazujemy i nie trzymamy w danych.
- Wypożyczenia — osobny kafel, oznaczony „wyp.”.
- Młodzież i rezerwy — wliczane (Real Madryt C, Castilla…).
- Odpowiedź: nazwisko po lewej, historia obok (bo bywa długa), bez zdjęcia i herbów.
- Dane: `stints: [{ club, from, to?, loan? }]` — prototyp trzyma transfery i wylicza z nich okresy; w docelowym kształcie wpisujemy okresy wprost.

Dane w prototypie są poglądowe (z pamięci).
