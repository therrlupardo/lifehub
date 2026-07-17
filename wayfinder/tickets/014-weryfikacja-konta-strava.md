---
id: 014
title: Weryfikacja konta Strava — czy da się utworzyć aplikację API bez subskrypcji
type: task
status: closed
assignee: mateusz.buchajewicz
blocked_by: [004]
---

## Pytanie

Nic do zdecydowania — robota HITL, która odblokowuje decyzję. [Research Stravy](004-research-strava-garmin.md)
wykazał, że **utworzenie aplikacji API wymaga subskrypcji Strava** (wg dokumentacji i FAQ; bez
dodatkowej opłaty za samo API). Mapa zakłada, że jedyną płatną subskrypcją Mateusza jest Bend
(50 PLN/rok) — więc jeśli wymóg jest realny, integracja Strava ma cenę, która zmienia rachunek
projektu i może przestawić roadmapę (sync automatyczny vs ręczny import eksportów).

Checklista dla Mateusza:

1. Wejdź na <https://www.strava.com/settings/api> zalogowany na swoje konto i spróbuj utworzyć
   aplikację (nazwa robocza `lifehub`, category: Data Importer, website i callback domain:
   `localhost`).
2. Zapisz wynik: udało się bez subskrypcji / zablokowane z komunikatem o subskrypcji.
3. Jeśli zablokowane — sprawdź cenę subskrypcji Strava w PL (rocznej) i zdecyduj, czy ją bierzesz.
   Werdykt (subskrypcja TAK/NIE) zapisz w odpowiedzi — to on ustawia miejsce Stravy w roadmapie.
4. Jeśli aplikacja powstała — zanotuj w odpowiedzi, że Client ID/Secret istnieją i gdzie są
   (samych sekretów nie wklejaj do repo).

## Odpowiedź

Rozstrzygnięte decyzją Mateusza 2026-07-13, bez wykonywania checklisty — **subskrypcja Strava
NIE będzie kupowana** („bezsensowna inwestycja"), więc weryfikacja konta jest bezprzedmiotowa.

Konsekwencje:

- **Integracja ze Strava API wypada z MVP.** Wszystkie potrzebne metadane treningu (czas, kcal
  itd.) wprowadzane **ręcznie** przy dodawaniu treningu — dokładnie tak, jak dziś w Notion.
- Model sesji wspinaczkowej ([002](002-model-sesji-wspinaczkowej.md)) przewidział to wprost
  („życie bez Stravy działa od pierwszego dnia; import to enrichment") — przechodzi bez zmian,
  ścieżka enrichmentu po prostu czeka.
- Integracja Strava zostaje na mapie jako **odłożony ticket
  [015 — Integracja ze Strava API](015-integracja-strava-api.md)**, do rozważenia w późniejszych
  etapach projektu (zablokowany przez roadmapę).
- Research z [004](004-research-strava-garmin.md) nie idzie do kosza — to gotowy podkład pod 015,
  gdyby decyzja kiedyś się odwróciła.
