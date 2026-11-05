---
id: 007
title: Reguły kategoryzacji i rozpoznawanie rodzaju transakcji
type: grilling
status: open
assignee:
github: #81
blocked_by: [003, 004]
---

## Pytanie

Jak wygląda **deterministyczna** automatyczna kategoryzacja i rozpoznawanie rodzaju transakcji
(bez LLM)?

Do rozstrzygnięcia:

- Kształt reguły: kontrahent / fraza w opisie / typ operacji (BLIK P2P, zakup kartą, przelew) /
  kwota — co z tego wchodzi do warunku, jaki jest priorytet przy konflikcie.
- Uczenie z decyzji: „zawsze tak kategoryzuj X” w trakcie kreatora vs osobny ekran reguł.
- Podpowiedź z kategorii mBanku dla nowego kontrahenta (mapowanie z ticketu kategorii).
- Kolejka „do decyzji”: przelewy BLIK do znajomych, gdzie kategoria siedzi w opisie („pizza”,
  „zaliczka domek”).
- **Rozpoznanie przelewu własnego** (własny numer rachunku, typ „przelew wewnętrzny”, własne imię
  i nazwisko) i **kandydata na zwrot** (wpływ od osoby z kwotą równą wydatkowi lub ich sumie).
- Co się dzieje z już skategoryzowaną historią, gdy reguła się zmienia.

## Odpowiedź
