---
id: 013
title: Model treningów nie-wspinaczkowych — czy i jak wchodzą do lifehub przy ręcznym wpisie
type: grilling
status: closed
assignee: mateusz
blocked_by: [004, 014]
---

## Pytanie

Wygraduowany z mgły po [researchu Stravy](004-research-strava-garmin.md), **przepisany po decyzji
z [014](014-weryfikacja-konta-strava.md)**: integracja Strava wypadła z MVP, wszystkie metadane
treningów wchodzą **ręcznie**. To zmienia stawkę — każdy trening nie-wspinaczkowy (piłka, bieganie,
rower, sporty okazjonalne) kosztuje teraz ręczny wpis, a nie darmowy import.

Do rozstrzygnięcia:

- **Czy treningi nie-wspinaczkowe w ogóle wchodzą do MVP?** Kryterium: czy jakiś cel roczny ich
  realnie potrzebuje („przebiegnij X km", „Y treningów piłki"). Jeśli żaden — moduł może w ogóle
  nie powstać, a pojedyncze cele załatwi pseudo-moduł `manual_entries` z kręgosłupa (ticket 001).
- Jeśli wchodzą: **jeden uogólniony byt** (`Activity`/`Workout`: sportType, data, czas, kcal?,
  dystans?, notatki) czy coś bogatszego per dyscyplinę? Ręczny wpis mocno przemawia za jednym
  chudym bytem — nikt nie będzie wpisywał splitów z palca.
- Jakie **strategie kręgosłupa celów** nad tym stanąć (np. `activities.count {sportType?}`,
  `activities.distance {sportType}`)?
- Model ma zostawić **miejsce na źródło danych** (`source: MANUAL` dziś, `IMPORT` gdyby wróciła
  Strava — odłożony ticket [015](015-integracja-strava-api.md)) — ale bez budowania czegokolwiek
  pod import już teraz.

## Odpowiedź

Rozstrzygnięte grillingiem 2026-07-16.

**Moduł wchodzi do MVP — i to nie przez cele.** Bramka z pytania zadziałała odwrotnie niż
rekomendacja: realne cele roczne to km biegu i (może) km roweru — te udźwignąłby
`manual_entries` — ale Mateusz chce dodatkowo **zbierać statystyki** z treningów, których do celu
nie podepnie (mecze piłki: „ile ich było i jak wyglądały", mimo że ich liczba jest losowa
i celem nie będzie). Log treningów jako log — to uzasadnia byt, nie pseudo-moduł. Sporty na start:
bieganie, rower, piłka, kajak.

**Jeden chudy byt `Activity`, parametry sportowe w worku JSON.** Wspólne pola jako kolumny; wszystko
zależne od sportu w polu `metrics` (JSON). Wariant rzadkich kolumn (rekomendowany) odrzucony na
rzecz elastyczności — zero migracji przy nowym parametrze. Ryzyko JSON-a (literówki, brak typów)
neutralizuje **rejestr sportów w kodzie**: TypeScript definiuje, jakie klucze dany sport ma
w `metrics` (`Run → {distanceKm}`, `Soccer → {distanceKm, goals, assists}`); z rejestru korzysta
formularz (pola widoczne per sport) i strategie. JSON jest formatem przechowywania — źródłem
prawdy o kluczach jest typowany kod.

**Lista sportów = rejestr w kodzie, nie tabela.** Enum `sportType` + rejestr pól. Nowy sport
(zdarzenie raz-na-rok) = drobna zmiana w kodzie i deploy (`pull && up`). Tabela edytowalna z UI
odrzucona: skoro definicje pól żyją w kodzie, sport dodany z UI byłby wydmuszką bez własnych pól.

**Strategie kręgosłupa: dwie, generyczne.**
- `activities.count {sportType?}` — licznik treningów;
- `activities.metricSum {metric, sportType?}` — suma dowolnego klucza z `metrics`
  (dystans: `{metric: "distanceKm", sportType: "Run"}`; kiedyś gole w sezonie — bez zmiany
  kręgosłupa). `THRESHOLD` („najdłuższy bieg ≥ 20 km") gratis — kręgosłup porównuje pojedynczy
  wkład, strategia ta sama.
Dokładnie w duchu 001: nowa potrzeba = nowe paramsy, nie nowa strategia.

**Źródło danych: kolumna `source: MANUAL | IMPORT`, default MANUAL.** Nic więcej pod import nie
powstaje — mechanika wróciłaby z odłożonym ticketem [015](015-integracja-strava-api.md).

**Zakres bytu:** `Activity` NIE obejmuje wspinaczki (`ClimbingSession`, ticket 002) ani treningów
domowych rozciąganie/siła/hangboard (`Session` z ticketu 003) — to sporty „zewnętrzne" wpisywane
po fakcie.

**Encje (nazwy EN, do modelu domeny):**

```
Activity
  id, date
  sportType     enum z rejestru w kodzie (RUN | RIDE | SOCCER | KAYAK | …)
  durationSec?  wpisywany jako HH:MM:SS
  kcal?
  notes?
  source        MANUAL | IMPORT  (default MANUAL)
  metrics       JSON; klucze definiuje rejestr sportów w kodzie
                (Run: distanceKm; Ride: distanceKm; Soccer: distanceKm, goals, assists;
                 Kayak: distanceKm)
```

Test kręgosłupa: „500 km biegu" = `activities.metricSum {metric: distanceKm, sportType: RUN}` /
CUMULATIVE / 500; „30 treningów kajakiem" = `activities.count {sportType: KAYAK}` / CUMULATIVE / 30.
Kręgosłup przeszedł bez zmian.
