---
id: 006
title: Import wyciągu — parsowanie, walidacja i deduplikacja
type: grilling
status: open
assignee:
github: #80
blocked_by: [001, 003, 016]
---

## Pytanie

Jak działa krok „wgraj wyciąg” kreatora miesiąca?

Do rozstrzygnięcia:

- Walidacja: zgodność okresu z miesiącem, suma wpływów/wydatków z preambuły vs suma wierszy,
  rachunek z preambuły vs konto w aplikacji.
- **Deduplikacja bez identyfikatora transakcji** (o ile research nie znajdzie formatu z ID):
  klucz z daty, kwoty i opisu — a co z dwiema identycznymi transakcjami tego samego dnia
  (w próbce: cztery identyczne zakupy po 22 zł w jednym miejscu)?
- Ponowny import tego samego lub nakładającego się okresu; import wyciągu za miesiąc już zamknięty.
- Co przechowujemy z surowego wiersza (pełny opis z nazwiskami i numerami rachunków kontrahentów
  vs wyciągnięty kontrahent) — prywatność a możliwość ponownej kategoryzacji.
- Kolizja transakcji ręcznej z zaimportowaną (ten sam wydatek wpisany i potem zaimportowany).

## Odpowiedź
