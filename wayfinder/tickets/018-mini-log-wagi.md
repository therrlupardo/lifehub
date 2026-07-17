---
id: 018
title: Mini-log wagi ciała — model pomiaru i cel wagowy w kręgosłupie
type: grilling
status: closed
assignee: mateusz.buchajewicz
blocked_by: []
---

## Pytanie

Wygraduowany z [modelu kaloryczno-przepisowego (016)](016-model-kaloryczny.md): jedyny realny
cel roczny w okolicy jedzenia to **waga** („zgubić/utrzymać X kg"), a waga to pomiar ciała,
nie jedzenia — dostaje własny mini-log poza modułem kalorycznym.

Do rozstrzygnięcia:

- **Model pomiaru**: czy `WeightMeasurement(data, kg)` wystarcza? Jeden pomiar dziennie czy
  wiele (rano/wieczorem)? Skąd wpis — tylko ręcznie, czy kiedyś z wagi/Garmina (pole `source`
  jak w [013](013-model-treningow-nie-wspinaczkowych.md))?
- **Test kręgosłupa**: cel „zejdź do X kg" to THRESHOLD *w dół* — dotychczasowy THRESHOLD
  („pierwsza droga na 8") jest w górę. Czy kształt THRESHOLD obsługuje kierunek, czy trzeba
  go poszerzyć? A „utrzymaj wagę X ±2 kg przez rok" — to (podobnie jak „średnio X kcal"
  z testu w 016) kształt utrzymaniowy, którego kręgosłup nie zna. Który wariant celu
  faktycznie ma sens na 2026/2027 — i czy kręgosłup wymaga zmian *teraz*?
- **Strategia**: np. `body.weight` — co zwraca (ostatni pomiar? min/max w roku?) i jak
  współgra z zamrożeniem na koniec roku.

## Odpowiedź

Rozstrzygnięte grillingiem 2026-07-17. Ticket przestawił się w trakcie: **żadnego celu wagowego
w kręgosłupie** — Mateusz nie chce tu celu, chce **log pomiarów ciała** szerszy niż sama waga:
okazjonalne wyniki od dietetyka (analiza składu ciała) albo z wagi domowej. Moduł wchodzi jako
czyste narzędzie (tabelka + formularz), dokładnie jak kalorie w [016](016-model-kaloryczny.md).

**Model: jeden szeroki wiersz, pola opcjonalne.** EAV / worek JSON (jak `metrics` w
[013](013-model-treningow-nie-wspinaczkowych.md)) odrzucony — tam uzasadniał go otwarty rejestr
sportów; tu zestaw metryk jest zamknięty i znany (to, co drukuje analizator dietetyka). Gdyby
kiedyś doszły obwody/ciśnienie — zwykła migracja o kolumnę.

```
BodyMeasurement
  id
  measuredAt    timestamp (data + godzina)
  weightKg      jedyne pole obowiązkowe
  hydrationPct?
  musclePct?  muscleKg?
  fatPct?     fatKg?
  note?         np. „u dietetyka", „po treningu"
```

- **Timestamp, nie dzień; wiele pomiarów dziennie dozwolone** — waga rano i wieczorem realnie
  się różni, godzina niesie informację.
- **% i kg przechowywane oba, bez wyliczania jednego z drugiego** — wpisuje się to, co na
  wydruku/wadze; wyliczanie rodzi rozjazdy zaokrągleń.
- **Bez pola `source`** — `note` wystarcza. W 013 `source` niósł semantykę techniczną
  (import Stravy); tu oba pomiary są ręczne, różni się tylko przyrząd, a pomiar z wagi domowej
  i tak poznać po samym `weightKg` (komplet pól składu = sygnatura wizyty u dietetyka).

**Przypomnienie o ważeniu: uogólnienie `ReminderRule` z [006](006-powiadomienia.md), nie nowy
byt.** Reguła dostaje `kind: ROUTINE | WEIGH_IN` (`routineRef` wymagane tylko dla `ROUTINE`);
dla `WEIGH_IN` tytuł „Stań na wagę", tap → formularz nowego pomiaru. Ten sam scheduler, ten sam
tick co godzinę, dalej głupi budzik bez zaglądania w dane. Rytm: maska dni tygodnia wystarcza
(np. sobota rano) — interwały „co 2 tygodnie" odrzucone, bo łamałyby bezstanowość głupiego crona
(trzeba by pamiętać datę ostatniego wysłania); za rzadkie ważenie rozwiązuje `enabled` jednym
tapnięciem.

**Kręgosłup: nietknięty.** Pytania z ticketu o kierunek THRESHOLD i kształt utrzymaniowy stały
się bezprzedmiotowe: komparator `GTE|LTE` i tak już istnieje od [001](001-kregoslup-celow.md)
(„waga ≤ 78 kg" było tam przykładem), a kształt utrzymaniowy pozostaje **odnotowaną luką przy
016** („średnio X kcal") — bez drugiej poszlaki wagowej. Strategii `body.weight` nie ma i nie
planujemy; gdyby cel wagowy kiedyś wrócił, THRESHOLD/LTE po najnowszym pomiarze jest gotowym
punktem startu.

**Wykresy** („kiedyś może") — świadomie poza planem: szczegół implementacyjny bez decyzji do
podjęcia teraz, nie zasługuje na mgłę.
