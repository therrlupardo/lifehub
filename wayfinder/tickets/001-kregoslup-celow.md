---
id: 001
title: Kręgosłup celów — jak roczny cel mierzy postęp z dowolnego modułu
type: grilling
status: closed
assignee: mateusz
blocked_by: []
---

## Pytanie

To jest serce produktu i dlatego pierwszy ticket na mapie. Cel roczny brzmi „utrzymaj 95% streaka",
„zrób 60 treningów wspinaczkowych", „przebiegnij 500 km" — trzy zdania o zupełnie różnych rzeczach,
które muszą być mierzone **jednym mechanizmem**, bo inaczej każdy nowy moduł będzie wymagał
dopisania nowego rodzaju celu.

Do rozstrzygnięcia:

- Jaka jest **wspólna abstrakcja**, którą moduły wystawiają, a cele konsumują? Strumień zdarzeń?
  Nazwane metryki agregowane po czasie? Coś innego?
- Jakie **rodzaje celów** istnieją: suma (500 km), licznik (60 sesji), odsetek (95% streaka), próg
  osiągnięty raz (pierwsza droga na 8), utrzymanie nawyku? Czy da się je sprowadzić do jednego
  kształtu, czy to naprawdę różne byty?
- Cel jest **roczny** — ale czy postęp liczymy narastająco, czy w oknach (tygodniowo/miesięcznie)?
  Co się dzieje z celem, gdy rok się kończy? Przenosi się? Archiwizuje?
- Czy cele mogą być **ręczne** (bez podpiętego modułu — np. „przeczytaj 12 książek", gdzie i tak
  odhaczam ręcznie)? Jak ręczne i automatyczne współistnieją?
- Czy postęp jest **liczony na żywo z surowych danych**, czy materializowany (snapshot dzienny)?
  To decyduje o tym, czy da się pokazać „jak szedłeś przez rok" i ile kosztuje dashboard.

Odpowiedź jest kontraktem, do którego dostosują się wszystkie pozostałe modele domeny.

## Odpowiedź

Rozstrzygnięte grillingiem 2026-07-13. Kontrakt:

**Abstrakcja: wirtualny strumień zdarzeń (wariant A2).** Cele konsumują strumień znormalizowanych
krotek `Contribution(eventDate, value, ref)`, ale strumień jest **interfejsem, nie tabelą** — nie ma
fizycznego logu zdarzeń. Strategie (`ContributionSource`) to kod, który czyta tabele modułów
bezpośrednio i emituje wkłady. Powody: retroaktywność (nowa strategia liczy się po całej historii,
bo czyta pełne wiersze modułu, nie zubożony payload) oraz brak drugiego miejsca prawdy (edycja
sesji w module jest automatycznie widoczna w celach; fizyczny log rozjechałby się przy korektach).
Świadomy koszt: strategia jest sprzęgnięta ze schematem tabel modułu — to sprzężenie jest jawne
i wersjonowane razem z kodem. Odrzucone: nazwane metryki materializowane jako dane (B — brak
retroaktywności, wymusza predefiniowany zestaw), fizyczna tabela `events` (A1 — dwa miejsca prawdy).

**Rodzaje celów: dokładnie dwa kształty.**
- `CUMULATIVE` — suma wkładów vs target (pokrywa sumy, liczniki: 500 km, 60 sesji, 12 książek);
- `THRESHOLD` — pojedynczy wkład vs target (max/min: „pierwsza droga na 8", „waga ≤ 78 kg").
Kierunek porównania (≥/≤) jest parametrem. Odsetek streaka (95%) NIE jest osobnym kształtem: to
CUMULATIVE na metryce dni-streaka z targetem **wyliczanym z kalendarza** (0,95 × dni kwalifikowane).
Co jest „dniem kwalifikowanym", decyduje strategia modułu rozciągania (ticket 003) — kręgosłup tylko
sumuje. „Utrzymanie nawyku" skreślone jako odrębny rodzaj — to streak w innym przebraniu.

**Okres: rok kalendarzowy.** Postęp liczony narastająco (okna tygodniowe/miesięczne odrzucone — to
byłby osobny byt „nawyk", poza tą mapą). Tempo („40 km za planem") to pochodna w locie:
`oczekiwane = target × dni_upłynęło / dni_całość`. Z końcem roku cel **zamarza** — wynik zostaje
w historii, zero automatycznego rolloveru; nowy rok = świadomie utworzone nowe cele. Wkłady wpisane
po fakcie liczą się po **dacie zdarzenia**, więc korekta danych może zmienić wynik zamrożonego
celu — to cecha, nie bug.

**Cele ręczne: pseudo-moduł.** Jedna tabela `manual_entries(data, wartość, notatka, cel_ref)` czytana
przez wbudowaną strategię `manual`; wpisy wiszą na celu, nie na globalnej nazwie metryki. Mechanika
identyczna jak przy celach modułowych — zero specjalnych przypadków. **Jeden cel = dokładnie jedno
źródło**: mieszanie strategii modułowej z ręczną furtką odrzucone; dane tymczasowe (moduł jeszcze
nie istnieje) rozwiązujemy później migracją `manual_entries` → tabele modułu.

**Liczenie: wszystko na żywo, zero materializacji.** Krzywa roczna („jak szedłeś przez rok") jest
odtwarzalna w locie z dat zdarzeń. Skala śmieszna (≤ kilka tys. krotek/rok, jeden użytkownik, RPi).
Jedyna dopuszczalna przyszła optymalizacja: cache przeliczalny w całości od zera — nigdy snapshot
jako zapis historii.

**Encje (nazwy EN, do modelu domeny):**

```
ContributionSource (kod, nie dane; strategia parametryzowana)
  key          "climbing.sessions" | "strava.distance" | "manual" | …
  params       np. { sport: "Run" }, { minGrade: 7 }
  emit(period) → [Contribution(eventDate, value, ref)]

Goal
  id, name
  year                 rok kalendarzowy
  sourceKey + params   dokładnie jedno źródło
  shape                CUMULATIVE | THRESHOLD
  comparator           GTE | LTE
  target               liczba ALBO formuła kalendarzowa
  — postęp, tempo, krzywa roczna: funkcje, nie kolumny
```

Test kontraktu (zdania z ticketu): „500 km" = strava.distance/CUMULATIVE/500; „60 treningów" =
climbing.sessions/CUMULATIVE/60; „95% streaka" = stretching.streakDays/CUMULATIVE/formuła;
„droga na 8" = climbing.maxGrade/THRESHOLD/GTE/8; „12 książek" = books.finished/CUMULATIVE/12.
Wszystkie się mieszczą. Parametryzacja strategii oznacza: nowa potrzeba = zwykle nowe paramsy,
rzadziej nowa strategia, nigdy zmiana w kręgosłupie.
