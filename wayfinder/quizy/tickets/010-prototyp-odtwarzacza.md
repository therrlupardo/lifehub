---
id: 010
title: Prototyp — odtwarzacz: ekran hosta i kontroler uczestnika
type: prototype
status: open
assignee:
blocked_by: [004]
---

## Pytanie

Jak wygląda i zachowuje się **rozgrywka** z obu stron ekranu?

To potrzeba nr 4 z wejścia („sensowna wizualizacja") w jej generycznej części — to, co wspólne
wszystkim typom pytań.

Do sprawdzenia prototypem:

- **Ekran hosta na dużym ekranie** — co jest stale widoczne poza treścią pytania: licznik odpowiedzi,
  timer, lista uczestników, wyniki, kod dołączenia. Ile z tego mieści się, nie zabijając treści.
- **Sterowanie hostem** — gdzie są przyciski „dalej / odsłoń / zamknij pytanie / pokaż wyniki".
  Czy host steruje z tego samego ekranu, co wyświetlany (jedno urządzenie z HDMI), czy z telefonu
  jako pilota. **To jest realna decyzja sprzętowa** — precedens: odtwarzacz treningu w lifehubie
  wygrał wariantem „wielki zegar, trzy przyciski"
  ([ticket 012](../../tickets/012-prototyp-odtwarzacza-treningu.md)).
- **Panel weryfikacji** — lista uczestników z odpowiedziami, jednym kliknięciem nadpisanie werdyktu
  i ±punkty.
- **Kontroler uczestnika** — ekran dołączania (kod/QR + nick), ekran odpowiedzi, ekran czekania,
  ekran wyniku. Co widzi uczestnik między pytaniami.
- **Ekran wyników** — po pytaniu i na koniec rozgrywki.

Prototyp przez `/prototype`. Artefakt linkowany stąd.

## Odpowiedź
