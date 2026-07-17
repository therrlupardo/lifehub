---
id: 002
title: Model sesji wspinaczkowej — histogram czy pojedyncze przejścia
type: grilling
status: closed
assignee: mateusz
blocked_by: []
---

## Pytanie

Dzisiejsza tabela w Notion zapisuje sesję jako **histogram**: jeden wiersz na sesję, kolumny 1–9 z
liczbą przejść w danej trudności, „Specjalne" na niewycenione, plus czas, kalorie, notatki. Nie ma
tożsamości drogi — wiadomo *ile i jakich*, nie wiadomo *których*.

Do rozstrzygnięcia:

- Zostajemy przy **histogramie** (szybkie wprowadzanie, prosty model, ale ślepy na projekty, rekordy
  życiowe i historię konkretnej drogi), czy przechodzimy na **pojedyncze przejścia** (droga jako byt,
  z nazwą/ścianką/stylem przejścia: flash, OS, RP, projekt)?
- Jeśli pojedyncze przejścia — czy da się zachować szybkość wprowadzania *na ściance*? Czy potrzebny
  jest tryb hybrydowy (szybki histogram teraz, doszczegółowienie później)?
- Co znaczy **„Specjalne"** i jak niewycenione drogi wchodzą do celów rocznych („zrób X dróg na 7" —
  czy niewyceniona się liczy)?
- **Skala 1–9**: czym dokładnie jest? Czy potrzebne są półstopnie (6+/6A)? Czy skala jest bytem w
  modelu (co odblokowuje kiedyś mapowanie na Font/Fb), czy zwykłym enumem?
- Czy **boulder i lina** to ten sam byt z flagą, czy dwa różne rodzaje sesji?
- Jak dołączają się **czas i kalorie z Garmina** (przez Stravę) do ręcznie wprowadzonej sesji — czy
  to jedna encja, czy dwie sparowane po dacie?

To najczęściej używany ekran w całej aplikacji, więc model musi znieść codzienne użycie na telefonie.

## Odpowiedź

Rozstrzygnięte grillingiem 2026-07-13.

**Czysty histogram — droga NIE jest bytem.** Sesja zapisuje *ile przejść w jakiej trudności*, nie
*które*. Zero tożsamości drogi, zero stylów przejścia (flash/OS/RP), zero projektów. Powody: drogi
na ściance komercyjnej są przekręcane co kilka tygodni (historia konkretnej drogi żyje krótko),
wprowadzanie na ściance musi być błyskawiczne, a kręgosłup celów niczego więcej nie potrzebuje —
„60 sesji", „X przejść na 7" i „pierwsza droga na 8" (maxGrade/THRESHOLD) liczą się z samego
histogramu. Odrzucone: pojedyncze przejścia (koszt wpisywania ~15 wierszy na sesję) oraz wariant
hybrydowy histogram+highlighty (rekomendowany, ale świadomie ucięty na rzecz prostoty). Tryb
hybrydowy „doszczegółowienia później" staje się bezprzedmiotowy.

**„Specjalne" = wiadro bez trudności.** Przejścia z `grade: NULL` (drogi niewycenione, konkursowe
itp.). Liczą się do sumy przejść i liczby sesji; każda strategia filtrująca po trudności
(minGrade, maxGrade) pomija je naturalnie — NULL nie przechodzi przez porównanie. Zero specjalnych
przypadków w kręgosłupie.

**Skala 1–9 = goły int.** Wewnętrzna skala ścianki jako mała liczba całkowita (NULL dla
specjalnych). Bez półstopni, bez bytu GradeScale. Jeśli pojawią się inne wyceny (Font, inna
ścianka), wtedy pomyślimy nad zmianą — dziś YAGNI.

**Boulder i lina = jeden byt z polem `discipline: BOULDER | ROPE`** (domyślnie BOULDER). Ten sam
histogram, te same strategie; strategia celu może filtrować po discipline.

**Czas/kalorie z Garmina: dwie encje, opcjonalny link.** ClimbingSession (ręczna) i zaimportowana
aktywność Strava to osobne byty; sesja może wskazać aktywność (opcjonalny FK, parowanie po dacie
z ręcznym potwierdzeniem). Czas/kcal czytane z podpiętej aktywności, ręcznie wpisywane gdy linku
brak. Życie bez Stravy działa od pierwszego dnia; import to enrichment. Mechanika importu — po
researchu Stravy (ticket 004).

**Reprezentacja histogramu: wiersze, nie kolumny** (rozstrzygnięte bez grillowania — konwencjonalna
normalizacja): `SessionEntry(sessionId, grade NULLABLE, count)` zamiast sztywnych kolumn 1–9.
Kolumny zabetonowałyby skalę; wiersz z `grade: NULL` naturalnie mieści „Specjalne".

**Encje (nazwy EN, do modelu domeny):**

```
ClimbingSession
  id, date
  discipline      BOULDER | ROPE  (default BOULDER)
  durationMin?    ręczne, ignorowane gdy podpięta aktywność
  kcal?           jw.
  notes?
  stravaActivityRef?   opcjonalny link do zaimportowanej aktywności

SessionEntry
  sessionId
  grade?          int 1–9, NULL = „Specjalne"
  count
```

Test kręgosłupa: `climbing.sessions` = COUNT(sesji); `climbing.ascents {minGrade?}` = SUM(count)
z filtrem po grade; `climbing.maxGrade` = MAX(grade) — wszystkie strategie czytają te dwie tabele
wprost. Kręgosłup przeszedł bez zmian.

**Aktualizacja 2026-07-13** (decyzja w [014](014-weryfikacja-konta-strava.md)): integracja Strava
wypadła z MVP — czas/kcal są od pierwszego dnia **wyłącznie ręczne** (`durationMin?`, `kcal?`),
dokładnie jak przewidziała ścieżka „życie bez Stravy". `stravaActivityRef?` zostaje w modelu jako
przygotowane miejsce, ale mechanika parowania i importu przenosi się do odłożonego ticketu
[015](015-integracja-strava-api.md).

**Aktualizacja 2026-07-14** (reakcja na [prototyp 011](011-prototyp-wprowadzania-sesji.md)):
decyzja **„skala = goły int 1–9, bez bytu GradeScale" jest w rewizji** — Mateusz chce wybierać
skalę per sesja (oficjalne linowe/boulderowe, customowe 1–9/1–10, formaty zawodów z zone/top).
Rozstrzyga ticket [017 — Model skal trudności](017-model-skal-trudnosci.md); histogram,
„Specjalne" jako `grade: NULL` i `discipline` pozostają w mocy.

**Aktualizacja 2026-07-17** (rozstrzygnięcie [017](017-model-skal-trudnosci.md)): rewizja
domknięta — `grade: int` zastąpione przez `gradeId: FK` do bytu `Grade` w ramach `GradeScale`;
sesja dostaje `scaleId`, `format` (HISTOGRAM | COMPETITION) i `compConfig?`; zawody dostają
osobną encję `CompetitionEntry`. Histogram, „Specjalne" jako NULL (teraz `gradeId: NULL`),
`discipline`, ręczne czas/kcal i `stravaActivityRef?` — bez zmian. Pełny bilans w odpowiedzi 017.
