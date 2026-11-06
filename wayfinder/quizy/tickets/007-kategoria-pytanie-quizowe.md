---
id: 007
title: Kategoria — Pytanie quizowe (bezpośrednia odpowiedź)
type: grilling
status: open
assignee:
blocked_by: [003]
---

## Pytanie

Jak wygląda **kontrakt typu „Pytanie quizowe"** — najprostszego formatu, a jednocześnie najtańszego
pełnego przebiegu systemu (kreator → biblioteka → rozgrywka → kod dołączenia → odpowiedź → punkty →
wynik). To pionowy plaster otwierający moduł.

Cztery rzeczy do rozstrzygnięcia:

1. **Widok hosta** — treść pytania na dużym ekranie. Czy dochodzi obrazek/wykres? Czy host odsłania
   poprawną odpowiedź na ekranie po zamknięciu pytania.
2. **Widok uczestnika** — kontroler. Odpowiedź może być: **piłkarzem** (autocomplete → `playerId`),
   **liczbą**, **nazwą/tekstem**, albo **wyborem z podanej puli**. Czy wszystkie cztery wchodzą od
   razu, czy zaczynamy węziej.
3. **Kształt odpowiedzi i weryfikacja.** `playerId` i pula są deterministyczne. Liczba — czy dopuszczamy
   tolerancję/„najbliżej wygrywa"? Wolny tekst — jak weryfikujemy (host klika ✓/✗, czy dopasowanie
   rozmyte). To jedyne miejsce w module, gdzie wolny tekst w ogóle się pojawia — rozstrzygnij,
   czy warto go w ogóle dopuszczać.
4. **Punktacja** — ryczałt za trafienie. Czy jest bonus za szybkość, czy waga ustawiana per pytanie.

Plus: czy ten typ używa trybu równoległego, naprzemiennego, czy obu.

## Odpowiedź
