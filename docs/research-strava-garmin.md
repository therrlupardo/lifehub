# Research: co realnie da się wyciągnąć ze Stravy (i czy Garmin jest potrzebny)

> Asset ticketu [004 — Research Strava/Garmin](../wayfinder/tickets/004-research-strava-garmin.md).
> Stan wiedzy: lipiec 2026. Źródła podlinkowane przy faktach.

## Wniosek (TL;DR)

**Strava wystarczy — dla aktywności.** Założenie z mapy (Garmin → Strava → lifehub, Garmina nie
dotykamy) potwierdza się dla wszystkiego, czego lifehub dziś potrzebuje: typ sportu, czas, kalorie
i tętno przechodzą z Garmina do Stravy i są dostępne przez API. Koszt jest umiarkowany, ale ma
**jedno poważne „ale"**:

1. **Utworzenie aplikacji API wymaga subskrypcji Strava** ([getting started](https://developers.strava.com/docs/getting-started/),
   [FAQ](https://communityhub.strava.com/developers-knowledge-base-14/strava-api-faq-12906)) —
   do zweryfikowania na koncie Mateusza (osobny ticket). To uderza w rachunek projektu: jeśli
   subskrypcji nie ma, integracja Strava kosztuje więcej rocznie niż Bend (50 PLN/rok).
2. Potrzebny jest **backend z trwałym stanem** (rotujące refresh tokeny) i — jeśli chcemy webhooki —
   publiczny callback URL (tunel wystarczy, z zastrzeżeniami niżej).
3. **Wellness (sen, HRV, Body Battery) do Stravy nie trafia wcale** — jeśli kiedyś będzie potrzebny,
   jedyna realna droga to nieoficjalne API Garmina (ryzykowne) albo ręczny eksport GDPR. Oficjalny
   Garmin Developer Program jest B2B i dla hobbysty nieosiągalny.

---

## 1. Uwierzytelnienie (OAuth 2.0)

- Standardowy authorization code flow; **access token żyje 6 h**, refresh token jest długożyciowy,
  ale **rotuje** — każde odświeżenie może zwrócić nowy refresh token, stary jest unieważniany.
  Aplikacja musi trwale zapisywać najnowszy token → to samo w sobie wymusza backend z bazą.
  ([docs: authentication](https://developers.strava.com/docs/authentication/))
- **Autoryzacja bez publicznego HTTPS jest bezproblemowa**: `localhost` i `127.0.0.1` są
  whitelisted jako redirect URI niezależnie od ustawionej callback domain. Po zdobyciu tokenów
  wywołania API nie sprawdzają żadnej domeny — backend na RPi za tunelem działa bez ograniczeń.
  ([docs](https://developers.strava.com/docs/authentication/), [forum](https://communityhub.strava.com/t5/developer-discussions/testing-strava-application-locally/td-p/26424))
- Scope minimalny dla lifehub: `activity:read_all` (obejmuje aktywności prywatne). Przy autoryzacji
  trzeba zgodzić się na udostępnienie **danych zdrowotnych** — bez tej zgody API wycina HR i kalorie
  z odpowiedzi.
- **Warunek wstępny: subskrypcja Strava jest wymagana do utworzenia aplikacji API** (bez dodatkowej
  opłaty za samo API). Do weryfikacji na koncie.

## 2. Limity zapytań

Domyślnie per aplikacja: **overall 200 req/15 min i 2 000/dzień; read 100/15 min i 1 000/dzień**;
samoobsługowy upgrade ×2 w dashboardzie. Reset okien o :00/:15/:30/:45, dzienny o północy UTC;
przekroczenie = HTTP 429. ([docs: rate limits](https://developers.strava.com/docs/rate-limits/))

Dla jednego użytkownika limity są pomijalne w codziennym syncu (kilka–kilkanaście requestów
dziennie). Jedyny moment, w którym bolą, to **pierwszy backfill historii**: kalorie wymagają
osobnego requestu per aktywność, więc np. 3 000 aktywności = 3–4 dni importu przy 1 000 read/dzień.
Jednorazowe, do przeżycia.

## 3. Warunki użycia

Aplikacja osobista to wprost przewidziany przypadek: każda nowa aplikacja startuje w
**„single-player mode"** — tylko konto właściciela może się autoryzować; do 10 athlete'ów bez
review. ([getting started](https://developers.strava.com/docs/getting-started/),
[developer program](https://communityhub.strava.com/developers-knowledge-base-14/our-developer-program-3203))

Zaostrzenie API Agreement z listopada 2024 (zakaz pokazywania danych innym użytkownikom, zakaz
treningu AI, zakaz replikacji Stravy) **nie dotyka aplikacji osobistej** — narzędzia do analizy
własnych danych pozostały dozwolone. ([press release](https://press.strava.com/articles/updates-to-stravas-api-agreement),
[DC Rainmaker](https://www.dcrainmaker.com/2024/11/stravas-changes-to-kill-off-apps.html))
Obowiązki praktyczne: obsłużyć webhook deautoryzacji (usunięcie danych), ewentualnie przycisk
„Connect with Strava" przy autoryzacji.

## 4. Pola aktywności

- **Lista** (`GET /athlete/activities`, SummaryActivity): `sport_type`, czasy (`elapsed_time`,
  `moving_time`), dystans, data, urządzenie. **Kalorii tu NIE ma.** Tętno (`average_heartrate`,
  `max_heartrate`, `suffer_score`) realnie przychodzi w JSON-ie, choć nie ma go w oficjalnym
  swaggerze — parsować surowy JSON, nie klientem generowanym ze spec.
  ([reference](https://developers.strava.com/docs/reference/), [forum o HR](https://communityhub.strava.com/developers-api-7/don-t-receive-heart-rate-data-from-activities-api-1681))
- **Szczegół** (`GET /activities/{id}`, DetailedActivity): dopiero tu jest **`calories`**, plus
  opis, splity, laps. Wzorzec: webhook/sync wykrywa nową aktywność → jeden GET po detal.
- **`sport_type` zawiera `RockClimbing` i `Soccer`** (oraz `WeightTraining`, `Workout` itd.) —
  enum pokrywa wszystko, co Mateusz robi. Mapowanie profilu aktywności Garmina na sport_type warto
  zweryfikować empirycznie na własnych danych po założeniu aplikacji.
- **Streams API** daje przebieg HR w czasie także dla aktywności bez GPS (ścianka, siłownia).
- Ograniczenie: **szczegóły treningu siłowego (ćwiczenia, serie, powtórzenia) nie są odczytywalne
  przez API** — Strava pokazuje je w aplikacji, ale GET /activities ich nie zwraca. Dla lifehub
  bez znaczenia (trening siłowy modelujemy sami, ticket 003).

## 5. Sync Garmin → Strava

Garmin wysyła do Stravy oryginalny plik FIT — **czas, kalorie i tętno przechodzą** i są widoczne
przez API (kalorie w detalu, HR w summary + streams), pod warunkiem zgody na dane zdrowotne.
([Strava support](https://support.strava.com/hc/en-us/articles/216918057-Garmin-and-Strava))
To domyka kluczową potrzebę mapy: **czas/kcal do dopięcia do ręcznej sesji wspinaczkowej są
osiągalne** (encja z ticketu 002).

Gotcha: edycja aktywności w Garmin Connect **po fakcie nie resynchronizuje się** do Stravy —
Strava trzyma pierwotny FIT.

## 6. Webhooki vs polling

- Strava ma Webhook Events API: eventy `create`/`update`/`delete` aktywności + deautoryzacja.
  Payload nie niesie danych — po `create` robimy GET po detal. Jedna subskrypcja per aplikacja
  (wystarczy). ([docs: webhooks](https://developers.strava.com/docs/webhooks/))
- Callback musi być **publicznie osiągalny** i odpowiadać w <2 s (walidacyjny GET z
  `hub.challenge`, potem ACK eventów). **Cloudflare Tunnel powinien działać** (oficjalny przykład
  używa ngroka, koncepcyjnie to samo), ale znane są przypadki blokowania walidacyjnego GET-a przez
  proxy/WAF Cloudflare — przy rejestracji subskrypcji trzeba się liczyć z debugowaniem, ew. regułą
  skip dla ścieżki callbacku. ([forum](https://communityhub.strava.com/developers-api-7/cannot-register-webhook-get-to-callback-url-does-not-return-200-1704))
- **Polling jest pełnoprawnym planem B**: przy jednym użytkowniku cron co 15–60 min mieści się w
  limitach z ogromnym zapasem, a „aktywność pojawia się w lifehub z godzinnym opóźnieniem" to dla
  tego produktu żaden problem. Webhook to optymalizacja, nie wymóg.

## 7. Historia (backfill)

`GET /athlete/activities` z paginacją (`per_page` max 200, `before`/`after`) pozwala zaciągnąć
**całą historię** bez limitu głębokości. Sama lista to kilkanaście requestów; detale (kalorie) —
patrz limity w §2. ([forum](https://communityhub.strava.com/developers-api-7/list-athlete-activities-limit-2535))

Alternatywnie jednorazowo: **bulk export archiwum Strava** (Settings → „Request your archive") —
ZIP z FIT/GPX/TCX + `activities.csv`, mailem po kilku godzinach; nieautomatyzowalny, ale dobry na
seed bez API. ([support](https://support.strava.com/hc/en-us/articles/216918437-Exporting-your-Data-and-Bulk-Export))

## 8. Garmin bezpośrednio

- **Oficjalnie: nieosiągalny.** Garmin Connect Developer Program jest „for business use" — proces
  aplikacyjny zakłada firmę; projekty osobiste nie są targetem.
  ([program FAQ](https://developer.garmin.com/gc-developer-program/program-faq/))
  A dawałby dużo: Health API ma sen, stres, Body Battery, HRV, całodobowe HR — z pushem.
- **Nieoficjalnie:** [python-garminconnect](https://github.com/cyberjunky/python-garminconnect)
  (2,6k★, aktywny, login przez `curl_cffi` impersonujący apkę Android) działa i daje pełny zakres
  wellness — ale to scraping łamiący ToS, Garmin okresowo psuje logowanie (marzec 2026: globalne
  401; `garth` po podobnej zmianie jest DEPRECATED). Projektować wyłącznie jako opcjonalny dodatek,
  odporny na wielotygodniowe awarie. [GarminDB](https://github.com/tcgoetz/GarminDB) (3,2k★) to
  gotowy przykład tej drogi (Garmin → SQLite).
- **Eksport GDPR konta Garmin** (ZIP mailem w 24–48 h: wszystkie FIT-y + wellness CSV/JSON) — dobry
  na jednorazowy backfill, nieautomatyzowalny.

## 9. Wellness a Strava

**Sen, HRV, Body Battery, stres i całodobowe HR do Stravy nie trafiają wcale** — integracja
przesyła wyłącznie aktywności; Strava nie ma modelu danych na wellness. Jeśli lifehub kiedyś
zechce tych danych, Strava odpada z definicji — zostaje nieoficjalny Garmin (§8) albo ręczne
eksporty. Dziś żaden moduł ani cel ich nie wymaga → poza zakresem MVP.

## 10. Konsekwencje dla lifehub

1. **Model treningów może stanąć na Stravie** — sport_type + czas + kcal + HR pokrywają potrzeby
   kręgosłupa celów i encji Garminowej z ticketu 002.
2. **Wymusza backend**: przechowywanie i rotacja tokenów, job syncujący (webhook lub cron-polling).
   To wsad do ticketu o stacku (008).
3. **Do weryfikacji przed zamknięciem tematu: czy konto Strava Mateusza może utworzyć aplikację
   API** (wymóg subskrypcji). Jeśli nie — decyzja finansowa: subskrypcja vs droga bez API
   (bulk export / eksport GDPR Garmina, ręczny, jednorazowy) vs nieoficjalny Garmin.
4. **Droga bez API istnieje, ale nie jest automatyczna** — nadaje się na seed historii, nie na
   codzienny sync.
