---
id: 013
title: Architektura i wpięcie modułu w lifehub
type: grilling
status: open
assignee:
github: #87
blocked_by: [003]
---

## Pytanie

Jak moduł Finanse wpina się w istniejący lifehub (Nx: `apps/api`, `apps/web`, `libs/domain`,
`libs/database`, Prisma)?

Do rozstrzygnięcia:

- Podział na moduł API i feature w webie, nawigacja (sekcja „Finanse”), routing kreatora.
- Reprezentacja kwot (grosze jako liczba całkowita vs `Decimal`) — jedno źródło prawdy dla
  API, bazy i frontu.
- Parsowanie CSV: na froncie czy w API; limit rozmiaru pliku.
- Izolacja `userId` zgodnie z ADR 0001; domyślne kategorie w migracji z deterministycznymi id
  (konwencja z `CLAUDE.md`) — jak to się godzi z kategoriami per użytkownik.
- Wrażliwość danych (numery rachunków, nazwiska kontrahentów w opisach) na Pi za Cloudflare
  Tunnel: czy wystarcza obecne zabezpieczenie, czy coś więcej (np. maskowanie przy zapisie).
- Biblioteka wykresów (czy lifehub już jakiejś używa).

## Odpowiedź
