---
id: 004
title: Tryb live — dołączanie, sterowanie hostem, tryby tury, protokół
type: grilling
status: open
assignee:
blocked_by: [002]
---

## Pytanie

Jak działa **rozgrywka na żywo** — od dołączenia po zamknięcie pytania?

Do rozstrzygnięcia:

- **Dołączanie.** Kod czy QR (czy oba)? Jak długi kod, jak długo żyje, czy da się dołączyć po
  starcie. Co widzi uczestnik przed pierwszym pytaniem.
- **Transport.** WebSocket czy SSE + POST. Kryteria: kilkanaście równoległych połączeń, ruch
  dwukierunkowy tylko przy odpowiedziach, prostota wdrożenia w NestJS. Rekomendacja do
  przedyskutowania: SSE wystarcza, bo uczestnik→serwer to rzadkie POST-y, a serwer→uczestnik
  to strumień jednokierunkowy — ale WebSocket jest jedną zależnością mniej w rozumowaniu.
- **Kto jest źródłem prawdy o stanie rozgrywki** — serwer, czy ekran hosta. Co się dzieje, gdy host
  odświeży stronę.
- **Tryb równoległy** — wszyscy odpowiadają naraz, host widzi licznik „5/7 odpowiedziało"; czy
  przejście dalej jest ręczne, automatyczne po komplecie, czy po timerze.
- **Tryb naprzemienny** — kolejka uczestników. Kto ustala kolejność, co się dzieje przy pominięciu,
  czy tura wygasa. Jak wygląda ekran czekających.
- **Limit czasu** — czy jest, czy jest per typ pytania, czy per rozgrywka. Co się dzieje z brakiem
  odpowiedzi po czasie.
- **Kiedy odsłaniamy wynik** — natychmiast po odpowiedzi, po zamknięciu pytania, czy dopiero na
  koniec. To decyduje, czy uczestnik podpatruje sąsiada.
- **Panel hosta** — lista uczestników, ich odpowiedzi, ręczne nadpisanie werdyktu i punktacji
  (kształt UI do prototypu, tutaj tylko *co* host musi móc zrobić).
- **Awarie** — rozłączenie telefonu w trakcie pytania, powrót, spóźnialski. Ile odporności
  budujemy, a ile świadomie odpuszczamy (wszyscy siedzą w jednym pokoju, host może naprawić ręcznie).

## Odpowiedź
