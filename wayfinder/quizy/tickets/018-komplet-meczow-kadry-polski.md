---
id: 018
title: Komplet meczów kadry Polski — czy zostaje w zakresie i skąd wziąć dane
type: grilling
status: open
assignee:
blocked_by: []
---

## Pytanie

Ustalenie wejściowe mapy mówi o **komplecie meczów kadry Polski**.
[Research źródeł](001-zrodlo-danych-pilkarskich.md) pokazał, że **nie wychodzi to z żadnego
z rekomendowanych źródeł**:

- zrzut Transfermarktu ma reprezentacje wyłącznie na **turniejach finałowych** (MŚ, Euro, Copa,
  AFCON, Puchar Azji) i wyłącznie od **2012** — bez Ligi Narodów i bez eliminacji;
- Wikidata nie modeluje pojedynczych meczów poza finałami;
- `jfjelstul/worldcup` daje mundiale (1930–2022, występy od 1970) i nic poza nimi.

Zostaje własne scrapowanie (Wikipedia, eu-football.info, 90minut.pl) — czyli dokładnie to,
czego układ „Wikidata jako kręgosłup" miał unikać.

Do rozstrzygnięcia:

1. **Do czego ten komplet jest realnie potrzebny?** Które kategorie pytań bez niego padają,
   a które radzą sobie na samych turniejach finałowych? Jeśli żadna kategoria go nie wymaga,
   to ustalenie wejściowe było życzeniem, nie wymaganiem — i wypada poza zakres.
2. **Jaka granularność wystarcza?** Sam wynik i data meczu, czy strzelcy, czy pełne składy?
   Koszt rośnie skokowo na każdym poziomie.
3. **Jeśli zostaje — skąd?** Licencja i realia scrapowania każdego kandydata, i czy ten materiał
   da się trzymać w osobnej, wyraźnie oznaczonej warstwie, tak by dało się go odciąć bez
   psucia reszty bazy.
4. **Czy to samo dotyczy innych reprezentacji**, czy Polska jest wyjątkiem uzasadnionym
   składem towarzystwa przy stole.

## Odpowiedź
