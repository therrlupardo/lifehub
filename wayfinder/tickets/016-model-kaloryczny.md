---
id: 016
title: Model kaloryczno-przepisowy — czy kalorie wchodzą i jaki minimalny model
type: grilling
status: closed
assignee: mateusz
blocked_by: []
---

## Pytanie

Wygraduowany z mgły po [researchu źródeł danych](005-research-zrodla-danych.md): Open Food Facts
czyni moduł **technicznie realnym** (live query po barcode + lokalny cache; ~68% polskich produktów
z kompletem makro; lookup po barcode omija dziury w tagach kraju). Techniczna wykonalność to jednak
nie to samo co zasadność — kalorie od początku „schodzą na dalszy plan" (najsłabiej związane
z celami rocznymi, najdroższe w treści własnej: przepisy).

Do rozstrzygnięcia:

- **Czy moduł kaloryczny w ogóle powstaje?** Kryterium jak przy treningach nie-wspinaczkowych
  ([013](013-model-treningow-nie-wspinaczkowych.md)): czy jakiś cel roczny realnie potrzebuje
  danych żywieniowych („utrzymaj X kcal średnio", „gotuj Y razy w tygodniu")? Jeśli żaden —
  moduł może nie powstać wcale albo zostać świadomie odłożony poza roadmapę.
- Jeśli powstaje: **minimalny model domeny** — `Product` (cache/kopia rekordu OFF + wpisy ręczne
  dla `status: 0`), `Recipe` (własne przepisy — z czego się składają, ile porcji), posiłek/dzienne
  spożycie (co i ile zjedzono danego dnia). Co jest bytem, a co denormalizowanym snapshotem
  (makro produktu może się zmienić w OFF — spożycie historyczne nie powinno się przeliczać)?
- **Propozycje posiłków** — pierwotny pomysł z wejścia. Czy to w ogóle funkcja modelu (potrzebuje
  tagów/kategorii przepisów), czy odkładamy jako „nice to have" poza plan?
- **Strategie kręgosłupa celów** nad tym (np. `nutrition.avg_daily_kcal`, `recipes.cooked_count`) —
  test kręgosłupa jak przy książkach i wspinaczce.

Wejście z researchu (rozstrzygnięte, nie wraca): OFF live query + cache, bez pełnych zrzutów;
opcjonalny seed podzbioru PL. Szczegóły:
[docs/research-zrodla-danych.md](../../docs/research-zrodla-danych.md).

## Odpowiedź

**Moduł powstaje — ale nie przez cele, tylko jako narzędzie.** Żaden cel roczny nie potrzebuje
danych żywieniowych i nie będzie potrzebował: kalorie/posiłki same z siebie nie są celem. Realnym
celem może być **waga** („zgubić/utrzymać X kg"), a moduł kaloryczny jest wtedy *pomocą*, nie
źródłem celu. Kryterium wejścia to samo co przy [treningach nie-wspinaczkowych (013)](013-model-treningow-nie-wspinaczkowych.md):
chęć zbierania danych + dwa konkretne użycia — (a) dziennik „co zjadłem, o której, z grubsza ile"
z dziennym podsumowaniem kcal/makro, (b) baza przepisów z policzonymi kaloriami do planowania
posiłków.

**Precyzja: porcje z grubsza, nie gramy.** Każdy produkt/przepis ma zdefiniowaną porcję
z kcal/makro; wpis w dzienniku to mnożnik porcji (0.5 / 1 / 2). Ważenie w gramach możliwe tylko
tam, gdzie jest tanie — raz, przy tworzeniu przepisu.

**Dziennik: płaska lista z godziną.** Dzień = lista wpisów `DiaryEntry(timestamp,
portionMultiplier, źródło)`. Bez bytu „posiłek" (śniadanie/obiad to co najwyżej przyszły widok
po godzinie). Trzy typy źródła wpisu:

- `PRODUCT` — produkt sklepowy z Open Food Facts (skan barcode / wyszukanie; lokalny cache +
  wpisy ręczne dla braków w OFF),
- `RECIPE` — porcja własnego przepisu,
- `QUICK` — szybki wpis ręczny („obiad u mamy, ~800 kcal"): nazwa + szacunek kcal, makro
  opcjonalne. Bez niego dziennik ma dziury przy każdym jedzeniu poza domem.

Składniki luzem (ad-hoc gramatura bez przepisu) odrzucone — dubluje ścieżkę przepisową.

**Snapshot przy logowaniu.** Wpis dziennika kopiuje kcal/makro w momencie logowania i nigdy się
nie przelicza — historia jest zapisem tego, co wiedziałeś wtedy. Edycja przepisu / aktualizacja
OFF działa od dziś. Spójne z zamrożeniem celów na koniec roku; bez wersjonowania przepisów.

**Przepis: składniki + ręczny nadpis.** `Recipe(nazwa, opis, liczba porcji)` MOŻE mieć listę
`RecipeIngredient(product, gramatura)` — wtedy kcal/porcję liczy się samo. Może też nie mieć
składników i mieć kcal/makro wpisane z palca (przepis babci, oszacowany raz). Precyzja tam,
gdzie chce się ją włożyć.

**Planer = baza przepisów z kcal, nic więcej.** Przepisy przeglądalne/filtrowalne z policzonym
kcal/makro na porcję; planowanie dzieje się w głowie. Bez bytów PlannedDay/PlannedMeal.
**Propozycje posiłków** (pierwotny pomysł z wejścia) — poza zakresem mapy jako nice-to-have.

**Waga ciała: osobny mini-log, poza tym modułem.** Waga to pomiar ciała, nie jedzenia —
nowy mały byt `WeightMeasurement(data, kg)` i ewentualny cel wagowy nad nim, nie nad kaloriami.
Wygraduowany do ticketu [018](018-mini-log-wagi.md).

**Strategie kręgosłupa: żadnych teraz.** Moduł wchodzi bez sprzężenia z celami (precedens:
streak motywacyjny też żyje poza celami). Wniosek z testu kręgosłupa do zapamiętania: „utrzymaj
średnio X kcal" to ani CUMULATIVE, ani THRESHOLD — gdyby cel kaloryczny kiedyś powstał,
kręgosłup potrzebuje trzeciego kształtu (średnia/utrzymanie). Nie budujemy go na zapas.

**Encje (nazwy angielskie):** `Product` (cache OFF + ręczne), `Recipe`, `RecipeIngredient`,
`DiaryEntry` (source: PRODUCT | RECIPE | QUICK, snapshot kcal/makro). Priorytet modułu bez
zmian: dalszy plan — o miejscu w roadmapie rozstrzyga [009](009-roadmapa-i-mvp.md).
