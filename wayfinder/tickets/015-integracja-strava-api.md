---
id: 015
title: Integracja ze Strava API — odłożona, do rozważenia po MVP
type: grilling
status: closed
assignee: mateusz.buchajewicz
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

## Odpowiedź

**Wypada poza zakres mapy — zamknięty bez rozstrzygania na trasie.** Rozstrzygnięcie roadmapy
([009](009-roadmapa-i-mvp.md)) umieściło Stravę jako warunkowy **etap 6, po MVP**, uruchamiany
dopiero „gdy ręczne wpisywanie metadanych zdąży zabolieć (albo nie)". Ten ticket z własnego założenia
wraca dopiero po zadziałaniu MVP — czyli za destynacją tej mapy, którą jest *plan analityczny gotowy
do kodu*. Plan nie potrzebuje tej decyzji: model ma już przewidziane miejsce na źródło „import"
(`ClimbingSession.stravaActivityRef?` w 002, `source: IMPORT` w 013), a research
([docs/research-strava-garmin.md](../../docs/research-strava-garmin.md)) jest gotowy do wyjęcia,
gdyby integracja wróciła jako osobny wysiłek. Do tego czasu metadane treningów wchodzą ręcznie.
