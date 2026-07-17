---
id: 015
title: Integracja ze Strava API — odłożona, do rozważenia po MVP
type: grilling
status: open
assignee:
blocked_by: [009]
---

## Pytanie

Świadomie zaparkowany decyzją z [014](014-weryfikacja-konta-strava.md): Strava premium nie będzie
kupowana teraz, metadane treningów wchodzą ręcznie. Ten ticket wraca do rozważenia w późniejszych
etapach projektu — najwcześniej po domknięciu roadmapy (stąd blokada), realnie gdy MVP już działa
i ręczne wpisywanie czasu/kcal zdąży zabolieć (albo nie).

Do rozstrzygnięcia, gdy wróci:

- Czy ręczne wpisywanie metadanych po jakimś czasie używania faktycznie doskwiera na tyle, że
  subskrypcja Strava się broni? (Koszt subskrypcji vs kilkanaście sekund na trening.)
- Jeśli tak — wdrożenie wg gotowego researchu:
  [docs/research-strava-garmin.md](../../docs/research-strava-garmin.md) (OAuth z rotacją tokenów,
  polling cronem jako plan B wobec webhooków, backfill historii, kalorie z detail endpointu).
- Model jest przygotowany: `ClimbingSession.stravaActivityRef?` (ticket 002) oraz model treningów
  nie-wspinaczkowych (ticket 013) mają przewidziane miejsce na źródło „import" obok „ręczne".
- Alternatywy do rozważenia w tym samym kroku: jednorazowe seedy z bulk exportu Stravy / eksportu
  GDPR Garmina (bez subskrypcji, bez API, ręczne) — może wystarczą.
