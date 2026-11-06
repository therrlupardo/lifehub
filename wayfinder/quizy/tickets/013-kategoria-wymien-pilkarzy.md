---
id: 013
title: Kategoria — Wymień piłkarzy (odpowiedź jest zbiorem)
type: grilling
status: open
assignee:
blocked_by: [003, 006]
---

## Pytanie

Jak wygląda **kontrakt typu „Wymień piłkarzy"** — pytania semi-otwartego, gdzie warunek zawęża pulę
typowo do 1–5 nazwisk, a punkty lecą za każde trafione.

Cztery rzeczy do rozstrzygnięcia:

1. **Widok hosta** — treść warunku. Czy host widzi pełną pulę poprawnych odpowiedzi (z solvera)
   i czy odsłania trafione na bieżąco. Czy uczestnicy widzą, ile nazwisk zostało do znalezienia.
2. **Widok uczestnika** — autocomplete, wielokrotnie. Jak wygląda lista już podanych przez siebie
   nazwisk, czy da się je cofnąć.
3. **Kształt odpowiedzi** — **zbiór** `playerId`. Ile prób ma uczestnik: nieograniczenie do
   wyczerpania czasu, czy limit (np. dokładnie tyle prób, ile jest odpowiedzi)? Bez limitu
   autocomplete zamienia się w brute force — to główne ryzyko tego typu.
4. **Punktacja** — punkt za każde trafienie. Czy jest kara za pudło, bonus za komplet, i czy liczy
   się kolejność (kto pierwszy, ten bierze nazwisko).

Plus:

- **Konfiguracja pytania** — pula wyznaczona warunkiem z katalogu
  ([ticket 006](006-silnik-warunkow-i-solver.md)) czy wypisana ręcznie przez autora? Warunek jest
  odporny na aktualizację danych, ręczna lista nie — ale warunek może zwrócić kogoś, kogo autor nie
  przewidział. Rekomendacja do przedyskutowania: warunek + możliwość wykluczenia pojedynczych wyników.
- **Tryb tury** — równoległy czy naprzemienny (klasyczne „wymieniamy na zmianę, kto się zatnie,
  odpada" to zupełnie inna gra — rozstrzygnij, czy ją chcemy).

## Odpowiedź
