# Research: darmowe źródła danych do zasilenia baz (jedzenie, ćwiczenia, książki)

> Asset ticketu [005 — Research źródła danych](../wayfinder/tickets/005-research-zrodla-danych.md).
> Stan wiedzy: 2026-07-14, wszystkie liczby weryfikowane na żywo (API/dumpy odpytane w trakcie
> researchu). Źródła podlinkowane przy faktach.

## Wniosek (TL;DR)

| Obszar | Werdykt | Strategia |
|---|---|---|
| **Jedzenie (Open Food Facts)** | Moduł kaloryczny jest **realny** | Live query po barcode + lokalny cache; opcjonalny seed podzbioru PL (~35 tys. wierszy) |
| **Ćwiczenia (stretching)** | Jest **mocny seed**: Free Exercise DB | Jednorazowy import JSON (public domain, 123 ćwiczenia stretching + zdjęcia); po angielsku — tłumaczenie własne/LLM |
| **Ćwiczenia (hangboard/wspinaczka)** | Otwartej bazy **nie ma** | ~10–20 własnych protokołów opisanych ręcznie — i tak są spersonalizowane |
| **Bend / Crimpd (własna historia)** | Crimpd: tak (CSV za Crimpd+ albo mail); Bend: tylko żądanie GDPR | Mail do supportu; przy porażce ręczne przepisanie lub start od zera |
| **Książki** | Skan → metadane **działa** dla PL+EN | Kaskada: Google Books → API Biblioteki Narodowej → Open Library (okładki) → e-isbn.pl |
| **Skale wspinaczkowe** | Gotowego mapowania z Kurtyką **nie ma** | Ręczna tabelka ~20–25 wierszy z pl.wiki (~1 h) — jeśli w ogóle potrzebna |

Wspólny wzorzec: **wszystko nadaje się do live query z lokalnym cache'em albo małego seeda** — nigdzie
nie trzeba (ani nie warto) ładować wielogigabajtowych zrzutów do Postgresa na Raspberry Pi.

---

## 1. Open Food Facts

### Pokrycie polskich produktów

Stan na 2026-07-14 (API `world.openfoodfacts.org/api/v2/search`):

- **Cała baza: 4 618 090 produktów**; z tagiem kraju Polska (`countries_tags_en=poland`):
  **35 554 produkty** (~0,77% bazy) — to ten sam podzbiór, który pokazuje pl.openfoodfacts.org.
- **Kompletność makroskładników**: 24 210 z 35 554 polskich produktów ma stan
  `nutrition-facts-completed` — **~68% ma komplet kcal/białko/tłuszcz/węglowodany**. Sprawdzony
  losowy rekord (5900512300108, masło Mlekovita) ma pełne `nutriments`.
- **Marki (liczba produktów z tagiem kraju PL)**: `lidl` 327, `biedronka` 245, `pilos` (Lidl,
  nabiał) 215, `mlekovita` 149, `wedel` 35, `milbona` (Lidl, nabiał) tylko 20 z tagiem PL.
- **Istotny haczyk**: tag kraju jest crowd-sourcowany. Mnóstwo produktów realnie stojących na
  półkach w Polsce (zwłaszcza marki własne Lidla: Milbona, Crownfield, Solevita — globalnie tysiące
  rekordów) jest otagowanych tylko `en:germany` itp. **Wyszukiwanie po kodzie kreskowym znajduje je
  niezależnie od tagu kraju** — ale filtr „kraj=Polska" przy budowie podzbioru je pominie. Marki
  własne Biedronki (Mleczna Dolina, Go Vege, Vital Fresh) mają pokrycie wyrywkowe — trzeba się
  liczyć z brakami przy mniej popularnych produktach.

Źródła: [API v2 search](https://world.openfoodfacts.org/api/v2/search?countries_tags_en=poland&page_size=1),
[pl.openfoodfacts.org](https://pl.openfoodfacts.org)

### API

- **Lookup po kodzie kreskowym**: `GET https://world.openfoodfacts.org/api/v2/product/{barcode}`
  (jest też v3). Parametr `fields=` zawęża odpowiedź (np. `product_name,brands,nutriments`).
- **Bez klucza i rejestracji dla odczytu.** Konto potrzebne tylko do zapisu (dodawanie/edycja).
- **Wymagany własny User-Agent** w formacie `AppName/Version (email)` — bez tego ryzyko bana.
- **Rate limity (na IP)**: **15 req/min** dla odczytu produktu, **10 req/min** dla wyszukiwania.
  Dla jednego użytkownika skanującego telefonem — bez znaczenia.
- **Wyszukiwanie tekstowe**: `/api/v2/search` obsługuje tylko filtry strukturalne; pełnotekstowe —
  legacy `/cgi/search.pl?search_terms=...&json=1` lub nowy Search-a-licious
  (search.openfoodfacts.org).

Źródło: [dokumentacja API](https://openfoodfacts.github.io/openfoodfacts-server/api/)

### Zrzut całej bazy

Rozmiary zmierzone HEAD-em 2026-07-14 (pliki odświeżane co noc):

| Format | URL | Rozmiar (gz) |
|---|---|---|
| MongoDB dump | static.openfoodfacts.org/data/openfoodfacts-mongodbdump.gz | **15,2 GB** |
| JSONL | static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz | **12,5 GB** |
| CSV (TSV, główne pola) | static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz | **1,28 GB** (~9 GB rozpakowane) |
| Parquet | huggingface.co/datasets/openfoodfacts/product-database (`food.parquet`) | **7,66 GB** |
| Delta | static.openfoodfacts.org/data/delta/index.txt | dzienne delty JSON z 14 dni |

- **Oficjalnego zrzutu per kraj nie ma.** Podzbiór PL trzeba wyciąć samemu — najwygodniej DuckDB na
  Parquecie (`WHERE list_contains(countries_tags, 'en:poland')`); DuckDB czyta Parquet z HF przez
  HTTP bez pobierania całości (`read_parquet('hf://datasets/openfoodfacts/product-database/food.parquet')`).
  Wynik: ~35,5 tys. wierszy, **kilkadziesiąt MB**. Cięcie robić na laptopie, nie na Pi.
- **Raspberry Pi**: pełny JSONL/Mongo do Postgresa — nierealne/bezcelowe (dziesiątki GB).
  **Podzbiór PL to trywialna tabela** — mieści się w RAM Pi z zapasem.

Źródło: [world.openfoodfacts.org/data](https://world.openfoodfacts.org/data)

### Licencja (ODbL)

- Struktura bazy: **ODbL**, zawartość rekordów: **DbCL**, zdjęcia produktów: **CC-BY-SA**.
- Obowiązki ODbL (atrybucja, share-alike, zakaz zamykania danych) **aktywują się dopiero przy
  publicznym udostępnianiu**. **Prywatny, jednoosobowy self-host to „internal use" — nie wymusza
  niczego.** Prywatny dziennik posiłków nie jest pochodną bazą.

Źródła: [terms of use](https://world.openfoodfacts.org/terms-of-use),
[ODbL summary](https://opendatacommons.org/licenses/odbl/summary/)

### Rekomendacja: seed vs live query

**Live query z lokalnym cache w Postgresie, opcjonalnie doszczepiony seedem PL.**

- Lookup po barcode omija problem tagów kraju: znajdzie Milbonę otagowaną jako Niemcy, którą seed
  „kraj=Polska" by pominął. Dla polskiego koszyka (dużo Lidla) to realna różnica w trafialności.
- 15 req/min to o rząd wielkości więcej, niż potrzebuje jeden człowiek; API darmowe, bez klucza.
- Cache trafień (tabela `products` z JSONB `nutriments` + timestamp) załatwia offline dla produktów
  kupowanych powtarzalnie — a te dominują w jednoosobowym gospodarstwie.
- Sensowny dodatek: jednorazowy **seed podzbioru PL** jako fallback offline i podpowiedzi w
  wyszukiwaniu tekstowym. Pełny zrzut na Pi: nie.
- Obsłużyć `status: 0` (produkt nieznany) — ręczny wpis użytkownika.

---

## 2. Bazy ćwiczeń

### Free Exercise DB — najlepszy kandydat na seed

- **Licencja: Unlicense (public domain)** — zero ograniczeń, dotyczy też grafik.
- **Pobranie**: `git clone` (repo ~98 MB) lub jeden plik
  [`dist/exercises.json`](https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json)
  (~1 MB). Pola: `name, force, level, mechanic, equipment, primaryMuscles, secondaryMuscles,
  instructions[], category, images[]`.
- **Rozmiar (policzone z JSON-a)**: **873 ćwiczenia**: strength 581, **stretching 123**,
  plyometrics 61, powerlifting 38, olympic weightlifting 35, strongman 21, cardio 14.
- **Grafiki**: 2 zdjęcia JPG na ćwiczenie (pozycja startowa/końcowa), ~2600 plików.
- **Język**: tylko angielski; instrukcje krok po kroku, konkretne.
- **Stretching realnie pokryty**: 123 pozycje typu Butterfly Stretch, Hip Flexor Stretch, Cat
  Stretch, Frog Stretch, kilkanaście SMR (rolowanie) — repertuar w stylu Bend, pokrywa ~80%.

Źródło: [github.com/yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db)

### wger

- Licencja danych: CC-BY-SA 4.0. Publiczne REST API bez auth
  ([wger.de/api/v2](https://wger.de/api/v2/)).
- **821 ćwiczeń** bazowych, 3279 tłumaczeń w ~22 językach — ale **polski: tylko 4 tłumaczenia**.
- Tylko **360 obrazków** na 821 ćwiczeń; brak kategorii stretching (baza siłowniana, ~50 ćwiczeń
  ma „stretch" w nazwie).
- **Ocena: przeciętna** — mniej stretchingu i grafik niż Free Exercise DB, atut tłumaczeń po polsku
  nie istnieje.

### Pozostałe

- **ExerciseDB** (exercisedb.dev): kod AGPL, ale dane (11 000+ ćwiczeń, GIF-y) tylko przez płatne
  API (RapidAPI), licencja mediów nieokreślona. Odpada.
- **MuscleWiki**: warunki API wprost zakazują scrapingu i offline'owego przechowywania mediów.
  Odpada.
- **everkinetic**: CC-BY-SA, 293 ćwiczenia, czysto siłowe, martwy projekt, popsute URL-e obrazków.
  Co najwyżej uzupełnienie siłowe.
- **yoga-api** ([github.com/alexcumplido/yoga-api](https://github.com/alexcumplido/yoga-api)): MIT,
  **48 asan** z opisami i ilustracjami — jedyny otwarty zbiór stricte rozciągająco-jogowy; mały,
  ale nadaje się jako dodatek do sekcji mobility.
- **Hangboard / wspinaczka: nie istnieje żadna otwarta baza ćwiczeń w stylu Crimpd.** Protokoły
  Crimpd to własność Lattice. Realistycznie: ~10–20 własnych protokołów (max hangs, repeaters,
  obwody), które i tak są spersonalizowane (rozmiar chwytu, obciążenie). Wartość Crimpd tkwi
  w timerach i strukturze protokołu, nie w „bazie ćwiczeń".

### Wniosek

**Seed z Free Exercise DB** (filtr `category = stretching`, opcjonalnie strength jako biblioteka
ogólna; ewentualnie doszyć 48 asan z yoga-api). Dwa zastrzeżenia:

1. **Wszystko po angielsku** — opisy po polsku to jednorazowe tłumaczenie ~120 ćwiczeń
   (ręcznie lub LLM-em).
2. **Wspinaczka/hangboard bez seeda** — użytkownik opisze swoje protokoły sam; to niewielka strata.

---

## 3. Bend / Crimpd — eksport własnej historii

### Bend (Bend Health & Fitness, Inc., USA)

- **Wbudowany eksport: brak śladów** — ani w apce, ani w opisach sklepów, ani w materiałach online.
- **Droga GDPR: formalnie istnieje.** [Polityka prywatności](https://bend.com/privacy) zawiera
  sekcję GDPR i wprost przyznaje prawo do kopii danych *„in a structured machine-readable format"*.
  Kontakt: **hello@bend.com**.
- **Doświadczenia użytkowników: zero publicznych relacji** z eksportu — nikt tego nie udokumentował.
- Realistycznie: w najlepszym razie surowy zrzut dat sesji, z którego streak trzeba odtworzyć
  samodzielnie.

### Crimpd (Crimpd, Inc., USA)

- **Wbudowany eksport: TAK — CSV, ale za paywallem Crimpd+** (~4,99 USD/mies. rocznie;
  [pricing](https://www.crimpd.com/pricing/): *„...and CSV export"*).
- **Wersja webowa istnieje** (my.crimpd.com) — zakładka History pokazuje treningi (zakres
  konfigurowalny); awaryjnie da się zeskrobać z sesji przeglądarki. Publicznego API/narzędzi brak.
- **GDPR: mocna podstawa** — [polityka](https://crimpd.com/privacy/) obiecuje *„download your
  Personal Information... in a portable and readily usable format"*. Kontakt: **support@crimpd.com**
  (odpowiedź 24–48 h).

### Wniosek praktyczny

| Apka | Najtańsza droga | Realizm |
|---|---|---|
| **Crimpd** | (a) mail do support@crimpd.com (GDPR, darmowe); (b) 1 miesiąc Crimpd+ i wbudowany CSV — kilka USD | Wysoki — CSV to reklamowana funkcja |
| **Bend** | mail do hello@bend.com z żądaniem kopii danych, cytując ich politykę | Średni — zero precedensów; przy małej historii tańsze ręczne przepisanie z ekranu History albo start od zera |

---

## 4. Książki — API metadanych po ISBN/tytule

### Test live (2026-07-14) na trzech polskich książkach

| Książka | BN (data.bn.org.pl) | Open Library | Google Books | Inventaire | e-isbn.pl |
|---|---|---|---|---|---|
| *Chłopki* 2023 (9788367674317) | pełny rekord | rekord + okładka | jest | brak | pełny rekord ONIX |
| *Kajś* 2020 (9788381910774) | pełny rekord | rekord + okładka | jest | brak | — |
| *Panna Nikt* 1994 (839002456X) | pełny rekord | **404, brak** | jest | — | — |

**BN ma wszystko po polsku, Google prawie wszystko, Open Library tylko nowsze/popularniejsze polskie
wydania, Inventaire/Wikidata praktycznie nic z polskich edycji.**

### Open Library

- Lookup: `https://openlibrary.org/isbn/{isbn}.json`; wyszukiwanie:
  `https://openlibrary.org/search.json?title=...&author=...` (radzi sobie z polskimi znakami).
- Bez klucza; 1 req/s anonimowo, 3 req/s z nagłówkiem `User-Agent` z nazwą apki i e-mailem.
- **Okładki**: `covers.openlibrary.org/b/isbn/{isbn}-L.jpg` — lookup po ISBN limitowany
  (100 req/IP/5 min); lookup po CoverID (`/b/id/{cover_i}-L.jpg`) **bez limitu** — brać `covers[0]`
  z rekordu.
- Pokrycie PL: dziurawe — bestsellery są, starsze wydania 978-83-* regularnie brakują.

Źródła: [API docs](https://openlibrary.org/developers/api), [Covers API](https://openlibrary.org/dev/docs/api/covers)

### Google Books

- Lookup: `https://www.googleapis.com/books/v1/volumes?q=isbn:{isbn}&country=PL&key={KEY}`.
- **Z darmowym kluczem: 1000 zapytań/dzień** (bez klucza łuszcząco — pula per IP bywa wyzerowana,
  w teście `429 RESOURCE_EXHAUSTED`).
- **Pokrycie PL: bardzo dobre** — znalazł nawet powieść z 1994 r. Okładki zwykle tylko thumbnail;
  metadane bywają ubogie przy `noview`.

Źródło: [Using the API](https://developers.google.com/books/docs/v1/using)

### Biblioteka Narodowa — data.bn.org.pl (odkrycie tego researchu)

- Endpoint: `https://data.bn.org.pl/api/institutions/bibs.json?isbnIssn={isbn}` oraz
  `?title=...&author=...` (formaty: json, xml, marcxml, marc).
  [Dokumentacja](https://data.bn.org.pl/docs/bibs).
- **Bez klucza, bez udokumentowanych limitów**; dostępne też
  [pełne zrzuty bazy](https://data.bn.org.pl/databases) (możliwy lokalny seed).
- Licencja: otwarte dane publiczne (dane.gov.pl).
- **Pokrycie PL: kompletne** — bibliografia narodowa, egzemplarz obowiązkowy; bogate rekordy
  (gatunek, hasła przedmiotowe, deskryptory BN).
- Minusy: **brak okładek**; brak książek anglojęzycznych spoza Polski; konwencja katalogowa
  („Kuciel-Frydryszak, Joanna", tytuł z „ : ").

### e-isbn.pl (rejestr ISBN prowadzony przez BN)

- `https://e-isbn.pl/IsbnWeb/api.xml?isbn={isbn}` — ONIX 3.0 XML, bez autoryzacji; rekordy od
  wydawców, mogą zawierać **okładkę, opis, biogram** (jeśli wydawca zgłosił).
  [Dokumentacja (PDF)](https://e-isbn.pl/IsbnWeb/start/Dokumentacja_API.pdf).
- Dobry uzupełniacz okładek/opisów dla nowych polskich wydań; minus: parsowanie ONIX-a.

### Pozostałe

- **ISBNdb** — brak darmowego tieru (od $14.99/mies.). Odpada.
- **Inventaire.io / Wikidata** — CC0, bez klucza, ale polskie ISBN-y `notFound`. Odpada dla PL.
- **lubimyczytac.pl** — brak API (wieloletnie prośby społeczności bez odzewu). Odpada.
- **w.bibliotece.pl** — brak publicznego API; nieistotne wobec data.bn.org.pl.

### Rekomendacja: kaskada z fallbackiem

Skan → ISBN → kaskada:

1. **Google Books** (z własnym darmowym kluczem, `country=PL`) — pierwszy strzał: jedyny sensownie
   pokrywa PL+EN naraz i od razu daje thumbnail.
2. Prefiks `978-83`/`83` → **data.bn.org.pl** — kanoniczne, bogate polskie metadane; bez limitów.
3. **Open Library** — fallback metadanych EN i **główne źródło dużych okładek** (po CoverID).
4. Okładka polska, gdy 1–3 zawiodą: **e-isbn.pl** (ONIX od wydawcy).
5. Wyszukiwanie po tytule (bez kodu): BN dla PL, Open Library `search.json` dla EN.

Architektonicznie: **live query przy skanie + lokalny cache na zawsze**. Kaskada 1+2 pokrywa
w praktyce 100% polskich ISBN-ów i ~wszystko po angielsku.

---

## 5. Skale wspinaczkowe

- **[OpenBeta/sandbag](https://github.com/OpenBeta/sandbag)** (MIT, npm: `@openbeta/sandbag`) —
  najlepsza otwarta biblioteka: YDS, francuska, UIAA, V-scale, Font i inne; mapowanie przez wspólny
  numeryczny *score* z zakresami (wzorzec wart zapamiętania — dobrze znosi skale o różnej
  rozdzielczości). Dane w tabelach TS w kodzie, nie jako JSON.
- **Skala Kurtyki nie występuje w żadnej otwartej bibliotece.** Jedyne mapowania: polska Wikipedia
  ([Skala trudności dróg skalnych](https://pl.wikipedia.org/wiki/Skala_trudno%C5%9Bci_dr%C3%B3g_skalnych)) +
  polskie serwisy (wspinanie.pl, bedro.eu) — i te źródła **różnią się między sobą** o pół stopnia.
- Licencja Wikipedii (CC BY-SA) przy przepisaniu ~20 wierszy faktów do własnej struktury —
  praktycznie bez znaczenia dla prywatnej apki.

**Wniosek: ręczna tabelka.** Gotowego źródła z pełnym zestawem (Font + V + Kurtyka + francuska +
UIAA) nie ma — Kurtyka i tak wymusza ręczną robotę. Skoro trudność w modelu to goły int 1–9,
a mapowanie byłoby tylko pomocniczym słownikiem: ~20–25 wierszy spisanych z pl.wiki + bedro.eu to
~1 h pracy i pełna kontrola nad rozbieżnościami.
