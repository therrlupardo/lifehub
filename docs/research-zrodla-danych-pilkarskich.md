# Research: źródło danych piłkarskich dla modułu quizów

Asset ticketu [Źródło danych piłkarskich — który zrzut da się zaimportować i co realnie niesie](../wayfinder/quizy/tickets/001-zrodlo-danych-pilkarskich.md).
Data: 2026-07-26. Wszystkie liczby Wikidaty policzone tego dnia zapytaniami SPARQL na `query.wikidata.org`.

## Rekomendacja w jednym akapicie

**Wikidata jako kręgosłup + zrzut Transfermarktu (`dcaribou/transfermarkt-datasets`, CC0) jako
wzbogacenie + `jfjelstul/worldcup` na składy mundialowe.** Wikidata jest jedynym kandydatem
z pokryciem *całej historii* piłki (389 418 piłkarzy, w tym emeryci i legendy) i jedyną, która
niesie trenerów oraz zdobywców trofeów — a przy tym jest CC0 i ma oficjalne zrzuty. Transfermarkt
daje to, czego Wikidacie brakuje: **daty i kwoty transferów, wypożyczenia, składy wyjściowe meczów
i statystyki liczbowe** — ale tylko dla sezonów **2012–2025** i tylko dla piłkarzy, którzy w tym
oknie grali. Klucz łączący istnieje i jest gęsty: **206 040 piłkarzy w Wikidacie ma Transfermarkt ID
(P2446)**.

Trofea **nie są w żadnym źródle przypięte do piłkarza jako gotowy fakt** — trzeba je wyliczać
z przecięcia „spell w klubie" × „klub wygrał rozgrywkę w sezonie". To jest wniosek, który realnie
kształtuje ticket o silniku warunków.

## Ocena kandydatów

| Kandydat | Licencja | Zasięg | Emeryci | Transfery | Trofea | Trenerzy | Składy meczów | Werdykt |
|---|---|---|---|---|---|---|---|---|
| **Wikidata** | CC0 | cała piłka, globalnie | ✅ pełne | ⚠️ spelle z datami, bez kwot | ⚠️ tylko wyliczalne | ⚠️ są, daty słabe | ❌ | **kręgosłup** |
| **Transfermarkt (dcaribou, CC0)** | CC0 na zrzut, ryzyko u źródła | 66 rozgrywek, 2012–2025 | ❌ tylko aktywni od 2012 | ✅ pełne, z kwotami | ⚠️ wyliczalne z meczów | ❌ brak tabeli | ✅ 2,8 mln wpisów (2012+) | **wzbogacenie** |
| **jfjelstul/worldcup** | CC-BY-SA 4.0 | mundiale 1930–2022 | ✅ | — | ⚠️ tylko MŚ | ✅ selekcjonerzy | ✅ **występy od 1970** | **dokładka na MŚ** |
| **openfootball** | CC0 / public domain | szeroko, ale płytko | ✅ | ❌ | ⚠️ mistrzowie lig | ❌ | ❌ (tylko strzelcy) | pomocniczo |
| **StatsBomb open data** | licencja własna, non-commercial-ish | garść sezonów/turniejów | — | ❌ | ❌ | ❌ | ✅ ale wąsko | **odpada** |
| **salimt/football-datasets** | **brak licencji** | 92 671 zawodników, w tym emeryci | ✅ | ✅ | ❌ | ❌ | ❌ | **odpada (prawnie)** |
| **API-Football / football-data.org** | API, limity | — | — | — | — | — | — | **odpada z definicji** (endpoint, nie zrzut) |
| **FBref / Sofascore (scraping)** | ToS zakazuje | — | — | — | — | — | — | **odpada** |

---

## 1. Wikidata — kręgosłup

**Licencja.** CC0 1.0, bez zastrzeżeń. Wolno pobrać, trzymać u siebie, użyć komercyjnie.
To jedyny kandydat bez cienia ryzyka.

**Skala (zmierzona 2026-07-26):**

| Fakt | Liczba |
|---|---|
| Osoby z zawodem *association football player* (Q937857) | **389 418** |
| Z nich mających choć jeden klub (P54) | **261 818** |
| Wszystkich stwierdzeń „członek drużyny" (P54) | **1 107 626** |
| Z nich z datą początku (P580) | **934 968** (84 %) |
| Piłkarze z datą urodzenia **i** obywatelstwem | **322 230** (83 %) |
| Piłkarze z Transfermarkt ID (P2446) | **206 040** |
| Piłkarze z pseudonimem (P1449) | **1 965** ⚠️ |
| Piłkarze z otrzymaną nagrodą (P166) | **5 117** ⚠️ |
| Trenerzy (Q628099) | **43 895** |
| Stwierdzeń „trener drużyny" (P286 na klubie) | **70 578**, z datą początku tylko **14 451** ⚠️ |
| Sezony rozgrywek ze zwycięzcą (P3450 + P1346) | **52 254** |

**Piłkarz (pyt. 3).** Imię/nazwisko, rok urodzenia i narodowość — pokrycie 83 %, w praktyce
bliskie 100 % dla kogokolwiek, kogo warto wstawić do quizu (braki siedzą w ogonie amatorów).
**Pseudonim: P1449 jest martwy (1 965 wpisów) — ale to fałszywy alarm.** Wikidata trzyma
pseudonim jako **etykietę** i **aliasy**: Q1394 to po prostu „Pelé", Ronaldo Nazário ma alias
„Ronaldo Fenômeno". Do autocomplete bierzemy `rdfs:label` (per język, w tym `pl`) + `skos:altLabel`,
a nie P1449. To rozwiązuje problem trzech Ronaldów lepiej niż osobne pole.

**Głębokość wstecz.** Pełna — Wikidata zna Deynę, Puskása i Garrinchę. Żaden zrzut oparty
o Transfermarkt-scraper tego nie ma. Dla quizu, w którym połowa kategorii to historia, **to jest
argument rozstrzygający**.

**Przynależność klubowa i transfery (pyt. 4).** P54 z kwalifikatorami `start time` / `end time`
(84 % ma początek). Wypożyczenia bywają oznaczone kwalifikatorem, niekonsekwentnie. **Kwot
transferowych praktycznie nie ma.** Czyli: „grał w Milanie i w Realu" — tak, pewnie.
„Przeszedł za 45 mln w 2009" — nie, po to jest Transfermarkt.

**Trofea (pyt. 5).** ⚠️ **Nie istnieją jako fakt na piłkarzu.** P166 ma 5 117 piłkarzy i to
w większości nagrody indywidualne (Złota Piłka, król strzelców). Trofea drużynowe modelowane są
odwrotnie: **na przedmiocie sezonu** (`2004–05 UEFA Champions League` → `winner` (P1346) →
`Liverpool F.C.`), i takich sezonów ze zwycięzcą jest **52 254**. Trofeum piłkarza wyliczamy więc:

```
piłkarz --P54[start,end]--> klub  ∧  sezon --P1346--> klub  ∧  sezon w oknie [start,end]
```

To jest wykonalne i szybkie w Postgresie po zdenormalizowaniu, ale **niesie znany fałszywy
pozytyw**: zawodnik zapisany w klubie przez cały sezon, który przyszedł w styczniu, albo był
na wypożyczeniu gdzie indziej. Dla quizu to akceptowalne (host ma władzę nadpisania werdyktu),
ale **warunek „zdobył X" trzeba w modelu nazwać wprost jako wyliczany, nie źródłowy** — to wchodzi
do ticketu o silniku warunków.

**Trenerzy (pyt. 6).** 43 895 osób, 70 578 stwierdzeń o prowadzeniu drużyny — ale **daty ma tylko
14 451 z nich (20 %)**. Relacja trener↔piłkarz („jego trenerem był X") wymaga przecięcia okresów,
więc bez dat jest niewyliczalna. **To najsłabsze miejsce Wikidaty** i jednocześnie miejsce,
w którym Transfermarkt nie pomaga, bo zrzut dcaribou w ogóle nie ma tabeli trenerów.
Konsekwencja: kategoria „jego trenerem był X" w kółku i krzyżyku stoi na danych,
których **nie mamy** — do decyzji w tickecie o kółku i krzyżyku, czy ją wycinamy, czy uzupełniamy
ręcznie dla wąskiej listy znanych trenerów.

**Statystyki liczbowe (pyt. 7).** Kwalifikatory `number of matches played` (P1350) i
`number of points/goals scored` (P1351) przy P54 — rzadkie i niekompletne. Traktujemy jako
nieobecne; Transfermarkt daje je porządnie dla 2012+.

**Składy meczów (pyt. 8).** ❌ Nie ma. Wikidata nie modeluje pojedynczych meczów poza finałami.

**Format i odświeżanie (pyt. 9).** Trzy drogi, w kolejności rozsądku:

1. **SPARQL do CSV, cięte na plastry** (`query.wikidata.org/sparql?format=json`) — dla naszego
   zakresu to kilkanaście zapytań po ~50–200 tys. wierszy. Publiczny endpoint ma limit 60 s,
   więc tniemy po lidze / po kraju / po dekadzie urodzenia. **To rekomendowana droga** — ładna
   dla przycisku „aktualizuj dane" raz na pół roku.
2. **Wikidata Query Service dumps / `latest-truthy.nt.gz`** (~ dziesiątki GB) — pełna kontrola,
   ale to godziny przetwarzania i osobny pipeline. Overkill.
3. **Wikidata REST/API po Q-id** — do punktowego dociągania pojedynczych bytów.

Odświeżanie przyrostowe: tak, po `schema:dateModified` albo po prostu pełny re-import plastrami
(dane mieszczą się w setkach MB w Postgresie).

## 2. Transfermarkt — `dcaribou/transfermarkt-datasets`

**Licencja (pyt. 1).** Repo i zrzut: **CC0 1.0** (zweryfikowane w pliku `LICENSE`), publikowane też
na Kaggle. **Ale CC0 nadaje autor zrzutu, nie Transfermarkt.** Dane pochodzą ze scrapowania
transfermarkt.de. Ryzyko nazwane wprost:

- ToS Transfermarktu zakazuje automatycznego pobierania; niemieckie/unijne **prawo sui generis
  do bazy danych** (dyrektywa 96/9/WE) chroni „istotną część" zawartości przed pobieraniem
  i wtórnym wykorzystaniem — a to jest istotna część.
- Praktyczne ryzyko dla **prywatnej aplikacji dla znajomych, bez monetyzacji i bez publikowania
  surowego zrzutu** jest bliskie zeru; nie znam precedensu ścigania konsumenta zrzutu.
- Ryzyko rośnie skokowo, jeśli gra stanie się publiczna z prawdziwego zdarzenia i zacznie
  wyglądać jak produkt. **To nie jest fundament, na którym warto budować cokolwiek publicznego** —
  stąd układ „Wikidata jako kręgosłup, Transfermarkt jako wzbogacenie": w razie czego odcinamy
  wzbogacenie i quiz nadal działa, tylko chudszy.
- My **nie scrapujemy sami** — pobieramy gotowy zrzut z CC0. To przesuwa ryzyko o jeden krok dalej,
  ale go nie zeruje.

**Zasięg (pyt. 2) — dokładnie, z `config.yml` projektu.** Sezony **2012–2025**, 66 rozgrywek:

- **Top5 + reszta Europy:** Bundesliga, LaLiga, Premier League, Serie A, Ligue 1, Eredivisie,
  Liga Portugal, Jupiler Pro League (+ play-offy), Süper Lig, Super League Grecja, Scottish
  Premiership, Premier Liga Rosja, Premier Liga Ukraina, Superliga DK, Bundesliga AT, Super League CH,
  **Ekstraklasa (PL1)** ✅, Allsvenskan, Eliteserien, Chance Liga, HNL, Super Liga Serbia, Superliga RO.
- **Ameryki i Azja:** Brasileirão, Argentyna, **MLS** ✅, Liga MX, Kolumbia, **Saudi Pro League** ✅,
  J1, K League 1, A-League.
- **Puchary krajowe i superpuchary:** DFB-Pokal, Copa del Rey, FA Cup, EFL Cup, Coppa Italia,
  KNVB Beker, Taça da Liga, Puchar Rosji, Puchar Ukrainy, Puchar Szkocji, Puchar Grecji,
  Puchar Danii + 9 superpucharów.
- **Europejskie klubowe:** ✅ **Champions League** (+ kwalifikacje), **Europa League** (+ kwal.),
  **Conference League** (+ kwal.), Superpuchar UEFA, Klubowe MŚ.
- **Reprezentacyjne:** ✅ **MŚ**, **Euro**, **Copa América**, Puchar Narodów Afryki, Puchar Azji.

**Luki zasięgu wobec naszych wymagań:** ❌ **Liga Narodów UEFA nie jest w allowliście**, ❌ eliminacje
MŚ/Euro też nie, więc **„komplet meczów kadry Polski" z tego źródła nie wyjdzie** — z Transfermarktu
dostaniemy Polskę tylko na turniejach finałowych, i tylko od 2012. Da się dopisać ID do allowlisty
i odpalić scraper samemu, ale to już własne scrapowanie, ze wszystkimi konsekwencjami z pyt. 1.

**Skala i tabele.** 12 tabel, CSV lub plik DuckDB, odświeżane **co tydzień**:
`competitions` (40+), `clubs` (400+), `players` (37 000+), `games` (79 000+),
`appearances` (1 800 000+), `player_valuations` (500 000+), `club_games` (150 000+),
`game_events` (1 100 000+), **`game_lineups` (2 800 000+)**, **`transfers` (87 000+)**,
`countries`, `national_teams`.

**Piłkarz (pyt. 3).** Imię, nazwisko, nazwa potoczna, data urodzenia, kraj urodzenia,
**obywatelstwo**, pozycja, noga, wzrost, aktualny klub, wartość rynkowa. Brak osobnego pola
„pseudonim" (jest w `name`). **37 tys. piłkarzy — to piłkarze występujący w wymienionych
rozgrywkach w latach 2012–2025.** Zidane, Maradona, Deyna: **nie ma ich**. To definiuje rolę
tego źródła jako wzbogacenia, nie kręgosłupa.

**Transfery (pyt. 4).** ✅ Najmocniejsza strona: 87 tys. rekordów z datą, sezonem, klubem „z"
i „do", **kwotą** i wartością rynkową w momencie transferu. Dla piłkarza obecnego w bazie historia
sięga początku jego kariery (profil TM niesie całość), więc dla kogoś aktywnego w 2012
dostajemy transfery i z lat 2000. **To jest jedyne realne źródło kwot i wypożyczeń.**

**Trofea (pyt. 5).** ❌ Brak tabeli honours. Wyliczalne z `games` (kto wygrał finał / kto zebrał
najwięcej punktów) — ale tylko 2012+. Do trofeów bierzemy Wikidatę.

**Trenerzy (pyt. 6).** ❌ **Brak zupełny.** Ani tabeli, ani kolumny.

**Statystyki (pyt. 7).** ✅ `appearances` — mecze, gole, asysty, kartki, minuty, per mecz,
więc per klub i per sezon agregujemy dowolnie. Znacznie więcej, niż potrzebujemy.

**Składy wyjściowe (pyt. 8).** ✅ **`game_lineups`, 2,8 mln wpisów — wyjściowa jedenastka i ławka,
per mecz.** To obala nasze wyjściowe założenie („spodziewamy się, że tego po prostu nie ma”):
**dla meczów z lat 2012–2025 z 66 rozgrywek składy mamy.** Kategoria „Uzupełnij składy" jest
wykonalna — ale wyłącznie na materiale od 2012 w górę. Finał LM Milan–Liverpool 2005 odpada.

**Format i odświeżanie (pyt. 9).** CSV lub `.duckdb` do pobrania z GitHuba/Kaggle, aktualizacja
tygodniowa po stronie autora. Nasz przycisk „aktualizuj dane" = pobierz świeże CSV → COPY do
staging → upsert. Przyrostowość: po `player_id`/`game_id`, trywialna.

## 3. Fjelstul World Cup Database (`jfjelstul/worldcup`)

**Licencja:** CC-BY-SA 4.0 — wolno użyć z atrybucją, ale **klauzula share-alike** dotyczy dzieł
pochodnych od bazy. Dla prywatnej gry bez redystrybucji danych to nieistotne; gdyby gra stała się
publiczna, wystarczy atrybucja w stopce.

**Co niesie:** 27 zbiorów, mundiale męskie **1930–2022** i kobiece 1991–2019, ponad 1,5 mln
punktów danych. Kluczowe dla nas: **`player_appearances` — jeden wiersz na piłkarza na mecz,
z informacją kto był w wyjściowym składzie, od 1970 roku**, plus `squads` (kadry z numerami
i pozycjami), `managers`, `goals`, `bookings`, `substitutions`, `awards`.

**Dlaczego to bierzemy:** to **jedyne** źródło składów wyjściowych sprzed 2012 — i to akurat
z meczów, które ludzie pamiętają. Formaty: CSV, JSON, SQLite, pakiet R. Statyczne (dojdzie
mundial 2026), więc „aktualizacja" to podmiana pliku raz na cztery lata.

## 4. Kandydaci odrzuceni — i dlaczego

**openfootball / football.db** — CC0, ładne, ale to przede wszystkim **terminarze i wyniki**
w formacie tekstowym Football.TXT. Repo `players` to biogramy (pozycja, wzrost, data i miejsce
urodzenia), **bez historii klubowej i bez transferów**; repo `worldcup` ma mecze i strzelców,
**bez składów**. Zostaje jako pomocnicze źródło nazw klubów, stadionów i mistrzów lig.

**StatsBomb open data** — świetne dane zdarzeniowe (eventy, 360), ale to narzędzie analityczne:
garść turniejów i sezonów, zero transferów, zero trofeów, licencja własna z ograniczeniami.
Do quizu bezużyteczne.

**salimt/football-datasets** — kusi (92 671 zawodników **łącznie z emerytami**, transfery, kontuzje,
kadra, **relacje koledzy-z-drużyny** — czyli dokładnie warunek „grali razem"). Ale repozytorium
**nie deklaruje żadnej licencji**, więc domyślnie „wszystkie prawa zastrzeżone", a dane są
scrapowane z Transfermarktu. Prawnie gorsza wersja tego, co już mamy w CC0. **Odrzucone** —
warte odwiedzenia ponownie, gdyby autor dodał licencję.

**API-Football, football-data.org** — odpadają z definicji celu: to endpointy z limitami, a nam
potrzebny zrzut do własnego Postgresa (autocomplete ~50 ms dla pokoju + zapytania po relacjach).
Ustalenie wejściowe z mapy się utrzymuje.

**FBref / Sofascore** — ToS zakazuje scrapowania wprost, brak zrzutu do pobrania. Nie wchodzimy.

**DBpedia** — pochodna Wikipedii, gorsza od Wikidaty pod każdym względem, który nas obchodzi
(spójność właściwości, świeżość, zapytywalność). Pominięta.

## 5. Rekomendowana kombinacja i jak ją posklejać

```
Wikidata (CC0)                    ──┐
  tożsamość, label+aliasy,          │
  rok ur., narodowość,              │   join po Transfermarkt ID (P2446)
  spelle klubowe z datami,          ├──►  Postgres
  trenerzy, sezony ze zwycięzcami   │      206 040 piłkarzy ma P2446
                                    │
Transfermarkt CC0 dump (2012–2025) ─┤
  kwoty, wypożyczenia, dokładne     │
  daty, statystyki, SKŁADY MECZÓW   │
                                    │
Fjelstul WC DB (CC-BY-SA)          ─┘
  składy mundialowe 1970–2022
```

Kolejność importu: Wikidata najpierw (tworzy `player`, `club`, `competition`, `season`),
potem Transfermarkt po P2446 (dopina `transfer`, `appearance`, `lineup`), potem WC DB po nazwisku
+ roku urodzenia (dopina `lineup` historyczny; ~200 nazwisk na turniej, więc ręczne domknięcie
niedopasowań jest realne).

## 6. Luki — jawnie, bez owijania

1. **Trenerzy i relacja trener↔piłkarz.** Wikidata ma 70 578 stwierdzeń, ale tylko 20 % z datami;
   Transfermarkt nie ma ich wcale. Kategoria „jego trenerem był X" **nie stoi na danych**.
   → wchodzi do ticketu o kółku i krzyżyku jako decyzja: wyciąć albo ręcznie zasilić wąską listę.
2. **Trofea są wyliczane, nie źródłowe** — z przecięcia spellu klubowego z sezonem wygranym przez
   klub. Znany fałszywy pozytyw: transfer w styczniu, wypożyczenie w trakcie sezonu.
   → wchodzi do ticketu o silniku warunków jako jawna właściwość modelu.
3. **Kadra Polski — komplet meczów nie wychodzi z żadnego kandydata.** Transfermarkt: tylko turnieje
   finałowe, 2012+. Brak Ligi Narodów i eliminacji. → osobna decyzja: czy „komplet meczów kadry"
   zostaje w zakresie, i jeśli tak, to skąd (Wikipedia/eu-football.info = własne scrapowanie).
4. **Składy wyjściowe tylko 2012+ (kluby) i mundiale 1970+.** Klubowe finały sprzed 2012 —
   nie mamy. → zawęża materiał kategorii „Uzupełnij składy".
5. **Kwoty transferowe tylko dla piłkarzy aktywnych po 2012.** Transfery Ronaldo do Realu w 2002
   nie ma w żadnym z tych źródeł jako kwota.
6. **Wypożyczenia** są w Transfermarkcie oznaczone, w Wikidacie niekonsekwentnie. Dla piłkarzy
   sprzed 2012 rozróżnienie „grał w" vs „był wypożyczony do" będzie miejscami błędne.
7. **Statystyki tylko 2012+** — zgodnie z ustaleniem, że są drugorzędne.

## 7. Co z tego wynika dla dalszych ticketów

- **Import i aktualizacja bazy piłkarskiej** — pipeline jest trójźródłowy, a nie jednoźródłowy;
  klucz łączący to P2446; „aktualizuj dane" = plastry SPARQL + świeże CSV + upsert.
- **Silnik warunków i solver** — musi rozróżniać fakty **źródłowe** (grał w klubie X w latach a–b)
  od **wyliczanych** (zdobył trofeum Y), bo te drugie niosą znany błąd.
- **Kategoria „Uzupełnij składy"** — wykonalna, wbrew wyjściowemu przypuszczeniu, ale na materiale
  2012+ (kluby) i MŚ 1970+.
- **Kategoria „Kółko i krzyżyk"** — kategoria „jego trenerem był X" jest zagrożona brakiem danych.
- **Kategoria „Wojaże"** — stoi mocno: spelle z Wikidaty + kwoty i wypożyczenia z Transfermarktu.

## Źródła

- [Wikidata Query Service](https://query.wikidata.org/) — wszystkie liczby policzone 2026-07-26
- [Property:P54 — member of sports team](https://www.wikidata.org/wiki/Property:P54),
  [P1346 — winner](https://www.wikidata.org/wiki/Property:P1346),
  [P166 — award received](https://www.wikidata.org/wiki/Property:P166)
- [dcaribou/transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) —
  [`config.yml`](https://github.com/dcaribou/transfermarkt-datasets/blob/master/config.yml) (lista rozgrywek i sezonów),
  [`LICENSE`](https://github.com/dcaribou/transfermarkt-datasets/blob/master/LICENSE) (CC0)
- [Football Data from Transfermarkt (Kaggle)](https://www.kaggle.com/datasets/davidcariboo/player-scores)
- [jfjelstul/worldcup — Fjelstul World Cup Database](https://github.com/jfjelstul/worldcup)
- [openfootball/players](https://github.com/openfootball/players),
  [openfootball/worldcup](https://github.com/openfootball/worldcup)
- [statsbomb/open-data](https://github.com/statsbomb/open-data)
- [salimt/football-datasets](https://github.com/salimt/football-datasets) (bez licencji)
- [Is Web Scraping Legal in Germany?](https://webscraping.fyi/legal/DE/) — prawo sui generis do bazy danych
