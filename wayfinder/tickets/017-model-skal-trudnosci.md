---
id: 017
title: Model skal trudności — wiele skal, sesja per skala, format zawodów
type: grilling
status: closed
assignee: mateusz.buchajewicz
blocked_by: []
---

## Pytanie

Wygraduowany z reakcji na [prototyp wprowadzania sesji](011-prototyp-wprowadzania-sesji.md):
Mateusz chce wybierać skalę trudności przy tworzeniu sesji. To **podważa zamkniętą decyzję
z [002](002-model-sesji-wspinaczkowej.md)** („skala = goły int 1–9, bez bytu GradeScale —
YAGNI"): YAGNI właśnie przestało obowiązywać.

Potrzebne wsparcie dla:

- **skal oficjalnych** — linowych i boulderowych (francuska 6a/6b…, Font/Fb itp.),
- **skal customowych** — 1–9 (obecna ścianka), 1–10, inne numeryczne,
- **formatów zawodów** — X boulderów, punkty za zone (czasem 1/2 zone'y) + top, czasem flash;
  na pozycję przypada checkbox, nie licznik (max = 1 per pozycja).

Do rozstrzygnięcia:

- **Czy `GradeScale` staje się bytem?** Jak wygląda: uporządkowana lista stopni per skala?
  Skale wbudowane (seed z ręcznej tabelki — research 005 potwierdził brak otwartego źródła)
  plus definiowane przez użytkownika?
- **Sesja wskazuje skalę** (wybór w kroku 1 steppera, pamiętany z ostatniego treningu) —
  co to znaczy dla `SessionEntry.grade`: int staje się referencją do stopnia skali?
- **Kręgosłup celów**: strategie `climbing.ascents {minGrade}` i `climbing.maxGrade`
  (THRESHOLD „pierwsza droga na 8") porównują stopnie. Porównanie działa w obrębie skali —
  a co między skalami? Czy cel roczny jest przypięty do skali? Jak liczy się `maxGrade`,
  gdy rok zawiera sesje w dwóch skalach (zmiana skali ścianki ~2026-03 już jest w danych
  historycznych — przegląd w [010](010-eksport-danych-z-notion.md))?
- **Zawody: skala czy osobny format sesji?** Punktacja zone/top/flash nie jest histogramem
  (`SessionEntry(grade, count)` nie mieści checkboxów per pozycja). Osobny typ sesji z własnym
  modelem wyniku? Jak wchodzi do celów (przejście z zawodów liczy się do `ascents`?)?
- **Migracja ustaleń z 002**: co dokładnie się zmienia w encjach `ClimbingSession` /
  `SessionEntry`, a co zostaje (histogram, `grade: NULL` = „Specjalne", discipline).

Po rozstrzygnięciu: zaprojektować układ kroku 2 steppera dla sesji zawodów (checkboxy) —
dziś w mgle.

## Odpowiedź

Rozstrzygnięte grillingiem 2026-07-17.

**`GradeScale` staje się bytem: drabina `rank + label`, bez półstopni.** Skala to uporządkowana
lista stopni; `rank` (int) definiuje porządek i służy porównaniom, `label` jest czysto
prezentacyjny. Seed: oficjalne (francuska linowa, Font boulderowa — z ręcznej tabelki, research
005 potwierdził brak otwartego źródła) plus dwie skale ściankowe: **Murall** (1–9, macierzysta
ścianka) i **Problem** (1–10). Użytkownik może tworzyć własne skale w aplikacji (nazwa + lista
etykiet w kolejności). `discipline` na skali to miękka podpowiedź filtrująca dropdown, nie twarde
ograniczenie.

**`SessionEntry` wskazuje stopień referencją (`gradeId`), nie gołym rankiem.** Sesja dostaje
`scaleId` (wybór w kroku 1 steppera, pamiętany z poprzedniego treningu); wiersz histogramu
wskazuje konkretny szczebel jako byt, z integralnością `grade.scaleId == session.scaleId`.
Kluczowy motyw: **odporność na relabeling** — Murall już raz zmienił skalę (9 kolorów → 1–9)
i taka zmiana ma być darmową edycją `label`, bez tworzenia nowej skali i bez ruszania historii.
Świadomie bez wersjonowania etykiet (nie pamiętamy, że rank 3 nazywał się 🟠); kontekst epok
niosą notatki sesji. Usuwać wolno tylko stopień bez przejść. `gradeId: NULL` przejmuje rolę
„Specjalne" — semantyka z 002 bez zmian.

**Kręgosłup celów: cel z filtrem trudności jest przypięty do skali.** `climbing.ascents
{scaleId?, minGradeId?}` i `climbing.maxGrade {scaleId}` porównują po `rank` wyłącznie w obrębie
jednej skali — naturalne rozszerzenie zasady „jeden cel = jedno źródło" na „jeden cel = jedna
skala". Mapowanie między skalami (Murall 6 ≈ Font 6A) odrzucone jako z gruntu umowne — YAGNI;
„przejdź 7A gdziekolwiek" = dwa cele THRESHOLD per skala. Cele bez filtra trudności
(`climbing.sessions`, `climbing.ascents` bez `minGrade`) pozostają ponad-skalowe.

**Zawody: osobny format sesji, nie skala.** Zone/top to wynik na pozycji, nie szczebel drabiny.
Format jest **konfigurowalny per sesja**: w kroku 1, po wyborze boulderingu, „Zawody" pojawia się
jako opcja w dropdownie skal, a pod spodem konfiguracja — liczba zon (1 lub 2), czy liczymy
flashe, liczba dróg; krok 2 generuje się z tej konfiguracji. Punktacja to funkcja prezentacyjna,
nie kolumna (reguły różnią się per zawody, surowe checkboxy pozwalają doliczyć dowolny wariant).
Sesja zawodów nie ma wiersza „Specjalne" — zawody to z definicji same „specjalne" drogi, wynik
w całości w `CompetitionEntry`; historyczne protezy typu „Specjalne = 22.5" przemapowuje dopiero
migracja (poza tą mapą). Do celów: `climbing.sessions` liczy sesję zawodów normalnie; topy
wliczają się do `climbing.ascents` bez stopnia (filtr trudności pomija je naturalnie — ta sama
zasada co `gradeId: NULL`).

**Encje po zmianie (bilans względem 002):**

```
GradeScale   id, name, discipline?          (miękka podpowiedź)
Grade        id, scaleId, rank, label       (label edytowalny, rank tylko porządkuje)

ClimbingSession
  id, date, discipline, notes?, durationMin?, kcal?, stravaActivityRef?
  format          HISTOGRAM | COMPETITION
  scaleId?        wymagane dla HISTOGRAM, NULL dla zawodów
  compConfig?     { zoneCount: 1|2, flashTracked: bool, positionCount: int }

SessionEntry      sessionId, gradeId?, count       (NULL = „Specjalne")
CompetitionEntry  sessionId, position, zonesReached 0..zoneCount, top, flash
```

Zostaje z 002: histogram wierszami, „Specjalne" jako NULL, `discipline`, ręczne czas/kcal,
`stravaActivityRef?`. Zmienia się: `grade: int` → `gradeId: FK`; sesja dostaje
`scaleId`/`format`/`compConfig`; dochodzą `GradeScale`, `Grade`, `CompetitionEntry`.

Układ kroku 2 dla zawodów (generowany z konfiguracji) — wygraduowany do ticketu
[019 — Prototyp ekranu sesji zawodów](019-prototyp-ekranu-zawodow.md).
