# Mapa: lifehub — plan analityczny

## Cel (Destination)

Kompletny **plan analityczny** aplikacji lifehub: model domeny wszystkich modułów, zamknięty i
uzasadniony wybór technologii, oraz roadmapa z wyznaczonym zakresem MVP. Mapa jest domknięta, gdy nie
zostało nic do zdecydowania i można siadać do kodu.

Produktem tej mapy są **dokumenty**, nie kod. Scaffolding, implementacja i postawienie hostingu to
osobny wysiłek, po zamknięciu mapy.

> **Status: mapa domknięta (2026-07-17).** Cel osiągnięty — model domeny wszystkich modułów, wybór
> stacku i roadmapa z zakresem MVP są kompletne; frontier jest pusty. Kolejny krok to wysiłek
> implementacyjny, startujący od etapu 0 (szkielet chodzący) z [roadmapy](../docs/roadmap.md).
>
> **Wysiłek implementacyjny żyje na GitHub Issues** (2026-07-17): roadmapa rozpisana na
> [milestone'y i issues](https://github.com/therrlupardo/lifehub/issues) — Etap 0–2 (MVP) rozbite na
> zadania, Etap 3–6 jako epiki. To osobny wysiłek; ta mapa (plan analityczny) pozostaje domknięta.
> Skrypt odtwarzający backlog: `scripts/create-github-backlog.sh`.

## Notatki

**Czym jest lifehub.** Osobista aplikacja dla jednego użytkownika (Mateusz), spinająca w jednym
miejscu: rozciąganie ze streakiem, roczne cele, log treningów (przede wszystkim wspinaczkowych),
kalorie/przepisy i planer książek.

**Prawdziwy motor projektu — ustalone przy wytyczaniu mapy.** Argument oszczędnościowy nie broni się:
jedyna płatna subskrypcja to Bend za 50 PLN/rok, świeżo opłacona. Wartością jest **konsolidacja**:
jeden panel i **roczne cele, które realnie widzą dane ze wszystkich modułów** — funkcja, której żadna
płatna apka nie daje. To odwraca hierarchię: punkt 6 z pierwotnego pomysłu (integracja celów z
modułami) nie jest „docelowo", tylko **sercem produktu**. Moduły 1–5 są *źródłami danych* karmiącymi
kręgosłup celów, a nie pięcioma osobnymi apkami.

**Ustalenia wejściowe (nie podlegają ponownej dyskusji bez powodu):**
- **Jeden użytkownik.** Bez multi-tenancy, onboardingu, RODO, sklepów z apkami.
- **PWA, web-first.** Android, iOS ignorujemy. Instalowalna na ekranie głównym.
- **Self-hosting**: Docker Compose na Raspberry Pi / lokalnej maszynie, wystawione tunelem
  (np. Cloudflare Tunnel). Pełny cron do codziennych powiadomień, brak limitów darmowego tieru.
- **Metadane treningów ręcznie — bez Stravy w MVP.** Pierwotne założenie „Garmin → Strava →
  lifehub" upadło: utworzenie aplikacji API wymaga subskrypcji Strava, której Mateusz świadomie
  nie kupuje. Czas/kcal i resztę metadanych wpisuje się ręcznie przy dodawaniu treningu (jak dziś
  w Notion). Integracja Strava zaparkowana jako odłożony ticket 015, do rozważenia po MVP.
- **Wspinaczka jest ręczna.** Dziś notowana w tabeli Notion jako *histogram przejść per trudność*
  (kolumny 1–9 + „Specjalne" na niewycenione, plus czas, kalorie, notatki). Garmin liczy drogi tylko
  na linie, a Mateusz wspina się głównie na boulderach — automatyzacja tu nie działa.
- **Treść przed kodem.** Wartość Bend/Crimpd i MyFitnessPal leży w bibliotece ćwiczeń i bazie
  produktów, nie w kodzie. Ćwiczenia rozciągające Mateusz opisze sam (z możliwością dodania
  zdjęć/grafik); jedzenie bierzemy z Open Food Facts + własnych przepisów.
- **Kalorie schodzą na dalszy plan** — najsłabiej połączone z celami rocznymi, najdroższe w treści.
- **Żadnych snapshotów danych z Notion na etapie planowania.** Tabele żyją (wspinaczka: 2–3
  wpisy/tydz.), a bez działających modułów zrzut nie ma konsumenta. Dane ogląda się na żywo
  przez Notion MCP; eksport wykonuje się raz, przy migracji.

**Skills, po które sięga każda sesja:** `/grill-me` i `/grill-with-docs` do modelowania domeny,
`/prototype` do pytań „jak to ma wyglądać / jak ma się zachowywać".

**Język:** rozmowa i dokumenty po polsku; nazwy w kodzie i modelu domeny po angielsku.

## Decyzje (Decisions so far)

<!-- jedna linijka na zamknięty ticket: gist + link do ticketu, który trzyma szczegóły -->

- [Kręgosłup celów — jak roczny cel mierzy postęp z dowolnego modułu](tickets/001-kregoslup-celow.md) —
  wirtualny strumień wkładów (strategie czytają tabele modułów, bez fizycznego logu zdarzeń); dwa
  kształty celu (CUMULATIVE/THRESHOLD); rok kalendarzowy, narastająco, zamrożenie na koniec roku;
  cele ręczne jako pseudo-moduł `manual_entries`; jeden cel = jedno źródło; wszystko liczone na żywo.
- [Model planera książek](tickets/007-model-ksiazek.md) — tylko stany (bez stron); daty na
  `Reading`, nie na książce (re-read = nowy wiersz, DISTINCT bookId w roku); `Book` z językiem
  egzemplarza, tagami i serią; planowanie = przestawialna kolejka priorytetów; strategia
  `books.finished` z paramsami `{language?, tags?, seriesId?}` — kręgosłup przeszedł test bez zmian.
- [Model sesji wspinaczkowej — histogram czy pojedyncze przejścia](tickets/002-model-sesji-wspinaczkowej.md) —
  czysty histogram, droga NIE jest bytem (bez stylów i projektów); „Specjalne" = przejścia z
  `grade: NULL`; skala = goły int 1–9 (zrewidowane w tickecie 017 → `gradeId`); boulder/lina jednym bytem
  z polem `discipline`; czas/kcal z Garmina jako druga encja z opcjonalnym linkiem; histogram
  jako wiersze `SessionEntry(grade?, count)`, nie kolumny — kręgosłup przeszedł test bez zmian.
- [Model rozciągania — ćwiczenie, plan treningowy, sesja i reguły streaka](tickets/003-model-rozciagania-i-streaka.md) —
  moduł poszerzony do treningów domowych z typami (`stretching`/`strength`/`hangboard`); dawka
  w `RoutineItem`, nie w ćwiczeniu; sesja = wykonanie z odhaczkami per pozycja (referencja, nie
  kopia); dzień = data rozpoczęcia; cel „95%" = frekwencja pełnych treningów vs dni kalendarzowe,
  bez harmonogramu/rest days/zamrożeń; streak motywacyjny = funkcja na żywo, osobno od celów.
- [Research — co realnie da się wyciągnąć ze Stravy](tickets/004-research-strava-garmin.md) —
  Strava wystarczy dla aktywności (czas/kcal/HR z Garmina przechodzą, jest `RockClimbing` i
  `Soccer`); wellness do Stravy nie trafia wcale; wymusza backend (rotujące tokeny), polling
  cronem to pełnoprawny plan B wobec webhooków; **uwaga:** utworzenie aplikacji API wymaga
  subskrypcji Strava. Raport: [docs/research-strava-garmin.md](../docs/research-strava-garmin.md).
- [Research — darmowe źródła danych do zasilenia baz](tickets/005-research-zrodla-danych.md) —
  moduł kaloryczny realny (Open Food Facts: live query po barcode + cache, bez pełnych zrzutów);
  stretching ma seed (Free Exercise DB, public domain, 123 ćwiczenia ze zdjęciami, po angielsku);
  hangboard/wspinaczka bez otwartej bazy — własne protokoły; książki: kaskada Google Books → API
  Biblioteki Narodowej → Open Library pokrywa PL+EN; Crimpd eksportowalny (CSV za Crimpd+/GDPR),
  Bend tylko GDPR; skale wspinaczkowe: ręczna tabelka (Kurtyki nie ma w żadnym otwartym źródle).
  Raport: [docs/research-zrodla-danych.md](../docs/research-zrodla-danych.md).
- [Powiadomienia — kanał i mechanika codziennego przypomnienia](tickets/006-powiadomienia.md) —
  konfigurowalny z aplikacji harmonogram przypomnień per rutyna (`ReminderRule`: rutyna + maska dni
  + pełna godzina), byt czysto powiadomieniowy bez skutków domenowych; kanał: wyłącznie Web Push
  (Pixel 8 Pro, FCM, klucze VAPID); treść minimalna (nazwa rutyny, tap → odtwarzacz); głupi cron —
  bez tłumienia i ponawiania; scheduler w aplikacji z tickiem co godzinę → backend musi być długo
  żyjącym procesem (wsad do wyboru stacku). Powiadomienia od celów rocznych odrzucone.
- [Wybór stacku technologicznego](tickets/008-wybor-stacku.md) — Angular + NestJS (osobna usługa,
  scheduler w `@nestjs/schedule`) w monorepo Nx; PostgreSQL (świadomie wbrew SQLite: zawodowy
  standard, brak ograniczeń) + Prisma; build w GitHub Actions → GHCR (repo trafia na GitHuba, na
  Pi tylko `pull && up`); Cloudflare Tunnel + logowanie w aplikacji (hasło, długa sesja); backup:
  nocny `pg_dump` na dysk USB przy Pi. Pełne uzasadnienia: [docs/stack.md](../docs/stack.md).
- [Weryfikacja konta Strava](tickets/014-weryfikacja-konta-strava.md) — rozstrzygnięte decyzją,
  nie checklistą: **subskrypcja Strava nie będzie kupowana**, metadane treningów wchodzą ręcznie
  przy dodawaniu treningu; integracja Strava odłożona do ticketu
  [015](tickets/015-integracja-strava-api.md) (zablokowanego przez roadmapę); model sesji
  wspinaczkowej (002) przechodzi bez zmian — ścieżka „życie bez Stravy" była w nim od początku.
- [Eksport historycznych treningów wspinaczkowych z Notion](tickets/010-eksport-danych-z-notion.md) —
  snapshot CSV świadomie **nie** powstał (tabela żyje, 2–3 wpisy/tydz. — eksport dopiero przy
  migracji); zamiast tego pełny przegląd danych na żywo przez Notion MCP: 272 sesje
  (2023-08 → 2026-07), środek ciężkości 3–5, max 7; „Specjalne" bywa ułamkowe (22.5 = topy+zona)
  i mieści całe sesje zawodów/obcych ścianek; sesje linowe w tej samej tabeli; CZAS tekstowy
  z anomaliami, KCAL=0 znaczy „brak pomiaru"; szczegóły i ścieżka dostępu MCP w tickecie.
- [Prototyp ekranu szybkiego wprowadzania sesji wspinaczkowej](tickets/011-prototyp-wprowadzania-sesji.md) —
  trzyetapowy stepper: (1) kiedy/dyscyplina/skala (pamięć ostatniego treningu, dowolna data
  wstecz), (2) lista dróg ze stepperami −/+ bez metadanych, (3) metadane z czasem HH:MM:SS
  i podsumowaniem-histogramem; wpis powstaje **po** treningu (timestampy per przejście bez
  sensu); long-press i log tapnięć odrzucone; ujawnił potrzebę wielu skal trudności →
  ticket 017.
- [Prototyp odtwarzacza treningu — auto-stoper prowadzący przez sesję](tickets/012-prototyp-odtwarzacza-treningu.md) —
  wygrał „wielki zegar": ekran = kolor fazy + ogromne cyfry, 3 przyciski ikonowe
  (wstecz/pauza/dalej), licznik do końca treningu w nagłówku; powtórzenia zaliczane jawnie
  (auto po szacowanym czasie odrzucone); bez przycisku „Zakończ" — porzucenie = wyjście;
  wsad PWA: Wake Lock obowiązkowy, WebAudio po geście, wibracje tylko Android.

- [Model kaloryczno-przepisowy — czy kalorie wchodzą i jaki minimalny model](tickets/016-model-kaloryczny.md) —
  moduł wchodzi jako narzędzie, nie przez cele (dziennik „co/kiedy/z grubsza ile" + baza przepisów
  z kcal); porcje z mnożnikiem zamiast gramów; dziennik = płaska lista `DiaryEntry` z godziną,
  trzy źródła wpisu (produkt OFF / porcja przepisu / szybki wpis ręczny), kcal/makro snapshotowane
  przy logowaniu; przepis liczy kcal ze składników albo ma ręczny nadpis; propozycje posiłków poza
  zakresem; waga ciała wygraduowana do osobnego mini-logu (ticket 018); bez strategii kręgosłupa —
  odnotowana luka: cel „średnio X kcal" wymagałby trzeciego kształtu celu (utrzymanie średniej).
- [Model treningów nie-wspinaczkowych — czy i jak wchodzą do lifehub przy ręcznym wpisie](tickets/013-model-treningow-nie-wspinaczkowych.md) —
  moduł wchodzi do MVP (nie przez cele, a przez chęć zbierania statystyk — mecze piłki); jeden
  chudy byt `Activity` (bieg/rower/piłka/kajak) z workiem JSON `metrics`, którego klucze definiuje
  rejestr sportów w kodzie (enum, nie tabela); strategie `activities.count {sportType?}`
  i `activities.metricSum {metric, sportType?}`; `source: MANUAL | IMPORT` bez budowy pod import —
  kręgosłup przeszedł test bez zmian.
- [Model skal trudności — wiele skal, sesja per skala, format zawodów](tickets/017-model-skal-trudnosci.md) —
  `GradeScale` staje się bytem: drabina `rank + label` bez półstopni (seed: francuska, Font,
  Murall 1–9, Problem 1–10 + skale użytkownika); `SessionEntry.gradeId` jako FK (relabeling
  skali darmowy — motyw: Murall już raz zmienił 9 kolorów → 1–9); cel z filtrem trudności
  przypięty do jednej skali (bez mapowań między skalami); zawody = osobny format sesji
  konfigurowalny per sesja (zony 1–2, flashe, liczba dróg; `CompetitionEntry` z checkboxami,
  bez „Specjalne"), topy liczą się do `ascents` bez stopnia; UI zawodów → ticket 019.
- [Mini-log wagi ciała — model pomiaru i cel wagowy w kręgosłupie](tickets/018-mini-log-wagi.md) —
  zwrot w grillingu: **bez celu wagowego i bez strategii kręgosłupa** — czysto narzędziowy log
  pomiarów ciała (waga + opcjonalny skład: nawodnienie/mięśnie/tłuszcz w % i kg) od dietetyka
  lub z wagi domowej; jeden szeroki wiersz `BodyMeasurement` z timestampem (wiele pomiarów
  dziennie), bez pola `source` (starczy `note`); przypomnienie o ważeniu przez uogólnienie
  `ReminderRule` o `kind: ROUTINE | WEIGH_IN`; kręgosłup nietknięty.
- [Prototyp ekranu sesji zawodów — krok 2 generowany z konfiguracji formatu](tickets/019-prototyp-ekranu-zawodow.md) —
  wygrał „pasek poziomu": zawody to osobny tryb sesji (segment Trening/Zawody, nie pozycja
  w dropdownie skal) z panelem konfiguracji; wynik drogi = jeden poziom na drabince
  nic < zona [< zona 2] < top [< flash], tap wypełnia „do tego szczebla" — kaskada egzekwowana
  w UI, stan niespójny niewyrażalny; liczniki na żywo u góry kroku 2; krok 3 = mapa dróg +
  kafle + metadane, bez histogramu; pager „jedna droga na raz" odrzucony (dowolna kolejność
  boulderów). `CompetitionEntry` z 017 bez zmian.
- [Roadmapa i zakres MVP](tickets/009-roadmapa-i-mvp.md) — **domyka cel mapy**; sekwencja
  pionowych plastrów, każdy z twardym kryterium „skończone" ([docs/roadmap.md](../docs/roadmap.md)):
  etap 0 szkielet chodzący (auth+PWA+pipeline na Pi) → **etap 1 cele+wspinaczka z migracją 272 sesji
  z Notion** (pierwszy moment przewagi, Notion porzucony) → **etap 2 rozciąganie (streak+odtwarzacz+push)
  domyka MVP**, bo dopiero to zastępuje Bend codziennie; po MVP: książki → kalorie+waga → aktywności
  nie-wspinaczkowe → Strava (warunkowo). MVP = oba codzienne nawyki, nie sam log. Modele wszystkich
  modułów były już rozstrzygnięte, więc to sekwencja implementacji, nie otwarte decyzje.

## Jeszcze niedoprecyzowane (mgła wojny)

Mapa domknięta — poniższe punkty nie wygraduowały w tickety, bo destynacja (plan analityczny)
została osiągnięta wcześniej. Wszystkie są **UI/decyzjami czasu implementacji**, więc przechodzą do
wysiłku wykonawczego wraz z etapem, do którego należą w [roadmapie](../docs/roadmap.md) — nie są
już otwartą częścią *tej* mapy.

- **Kształt UI — dashboard.** Główny panel spinający moduły i cele. Ekran szybkiego wprowadzania
  sesji wygraduował do własnego ticketu prototypowego po rozstrzygnięciu modelu sesji; odtwarzacz
  treningu podobnie (ticket 012).
- **Ekran dziennika posiłków.** Logowanie wpisu (skan barcode → OFF, wybór przepisu, szybki wpis)
  i widok dnia z sumą kcal/makro. Model rozstrzygnięty w
  [tickecie 016](tickets/016-model-kaloryczny.md); czy zasługuje na prototyp w tej mapie, czy
  projektuje się przy implementacji, rozstrzygnie miejsce kalorii w roadmapie (ticket 009).
- **Rekomendacje ćwiczeń.** Rotacja? Podpowiedzi „dawno nie robiłeś X"? Nic? Substrat (biblioteka
  ćwiczeń + typy treningów) już istnieje; kształt — o ile w ogóle — do rozstrzygnięcia później.
- **Import danych historycznych.** Ile historii z Notion ma trafić do systemu — po
  [przeglądzie danych](tickets/010-eksport-danych-z-notion.md) wiadomo, co migracja musi
  udźwignąć: 272+ sesji, ułamkowe „Specjalne", sesje zawodów/obcych ścianek bez histogramu,
  sesje linowe, zepsute CZAS-y, KCAL=0 jako brak pomiaru, zmiana skali ścianki ~2026-03. Sam
  eksport wykonuje się przy migracji (patrz Notatki). Część stravowo-garminowa odpadła wraz
  z integracją — wróciłaby najwyżej z odłożonym ticketem 015. Research źródeł (005)
  doprecyzował ścieżki dla historii Bend/Crimpd: Crimpd — CSV za Crimpd+ albo mail GDPR
  (realistyczne); Bend — tylko mail GDPR, bez precedensów. Czy w ogóle ją odzyskiwać,
  rozstrzygnie się razem z zakresem migracji.
- **Sprzęt.** Czy Raspberry Pi/serwerek już jest, czy trzeba go kupić i przygotować. Przy wyborze
  stacku (008) doprecyzowało się, że do Pi ma być podpięty dysk USB (backupy aplikacji + domowy
  dysk sieciowy na zdjęcia/ogólny backup) — samo postawienie sprzętu pozostaje poza tą mapą
  (implementacja), ale zakupy/konfiguracja mogą wymagać ticketu typu task, jeśli coś zablokują.

## Poza zakresem (Out of scope)

Świadomie wycięte z *tego* wysiłku. Nie wraca, chyba że przerysujemy cel.

- **Implementacja, scaffolding repo i postawienie hostingu.** Cel mapy to plan; kod jest kolejnym
  wysiłkiem.
- **iOS, sklepy z aplikacjami, wielu użytkowników, sprzedaż na zewnątrz.** Aplikacja jest osobista.
- **Propozycje posiłków** („ugotuj X, zmieścisz się w budżecie"). Pierwotny pomysł z wejścia,
  odcięty przy [modelu kaloryczno-przepisowym](tickets/016-model-kaloryczny.md): planer to baza
  przepisów z kcal, planowanie dzieje się w głowie. Wróci najwyżej jako osobny wysiłek po MVP.
- **Integracja ze Strava API** ([ticket 015](tickets/015-integracja-strava-api.md), zamknięty).
  Roadmapa umieściła ją jako warunkowy etap 6 uruchamiany dopiero „gdy ręczne wpisywanie zdąży
  zabolieć" — czyli za destynacją mapy (plan gotowy do kodu). Plan jej nie potrzebuje: model ma
  gotowe miejsce na źródło „import", a research czeka. Wróciłaby jako osobny wysiłek po MVP.
