# Roadmapa lifehub

Kolejność budowy aplikacji lifehub, w plastrach. Każdy etap ma jedno twarde kryterium
„skończone" — dopóki nie jest spełnione, etap trwa. Roadmapa jest ostatnim dokumentem planu
analitycznego: jej domknięcie znaczy, że **można siadać do kodu**.

Kryterium całości jest brutalne: wersja, która nie zastąpi Notion i Bend w *codziennym* użyciu,
jest martwa. Dlatego MVP kończy się dopiero tam, gdzie Mateusz realnie przełącza oba nawyki na
lifehub — nie wcześniej.

## Zasady sekwencjonowania

- **Kręgosłup celów jest sercem produktu**, więc pierwszy pionowy plaster to *cele + jedno
  źródło danych*, a nie sam log. Każdy kolejny moduł podpina się do istniejącego kręgosłupa.
- **Pionowe plastry, nie warstwy poziome.** Każdy etap idzie przez cały stos (baza → API →
  UI → PWA) dla wąskiego wycinka, zamiast budować „całą bazę", potem „całe API".
- **Jedno źródło prawdy od dnia przełączenia.** Moduł uznajemy za wdrożony dopiero, gdy
  odpowiadający mu byt znika ze starego narzędzia (Notion, Bend) — nie tolerujemy życia
  równoległego dłużej niż trwa sam etap.

## Etapy

### Etap 0 — Szkielet chodzący

Najcieńszy możliwy deploy, bez logiki domenowej: pusta aplikacja, która żyje na docelowym
sprzęcie za tunelem. Cel etapu to **odkryć ryzyka hostingu, zanim jest co testować** — tunel,
HTTPS, instalowalność PWA, cały łańcuch CI → GHCR → Pi → `pull && up`.

Zakres:
- Monorepo Nx (Angular front + NestJS API + osobna usługa schedulera), zgodnie z
  [wyborem stacku](stack.md).
- Logowanie hasłem z długą sesją, PostgreSQL + Prisma, pusty schemat.
- Powłoka PWA instalowalna z ekranu głównego (manifest, service worker, ikona).
- Pipeline: build w GitHub Actions → obraz do GHCR → na Pi tylko `pull && up`; Cloudflare
  Tunnel; nocny `pg_dump` na dysk USB.

**Skończone, gdy:** z telefonu, z ikony na ekranie domowym, otwierasz pustą aplikację, logujesz
się, a obraz przyjechał na Pi przez pełny pipeline (nie ręcznie).

> Uwaga: samo *postawienie hostingu i implementacja* są w mapie wayfindera świadomie poza
> zakresem — mapa produkuje plan, nie kod. Etap 0 należy do roadmapy jako **pierwszy krok
> wykonawczy po zamknięciu mapy**; opisujemy go tutaj, żeby sekwencja była kompletna, ale
> realizuje się go już w wysiłku implementacyjnym.

### Etap 1 — Cele + wspinaczka (MVP, część A)

Pierwszy pionowy plaster i pierwszy moment przewagi nad status quo. Kręgosłup celów
([model](../wayfinder/tickets/001-kregoslup-celow.md)) plus wspinaczka jako pierwsze źródło —
najbogatsze dane, zero pracy nad treścią, prototypy UI już rozstrzygnięte.

Zakres:
- Model sesji wspinaczkowej ([002](../wayfinder/tickets/002-model-sesji-wspinaczkowej.md)) i skal
  trudności ([017](../wayfinder/tickets/017-model-skal-trudnosci.md)): `GradeScale`, histogram
  `SessionEntry(gradeId?, count)`, format zawodów `CompetitionEntry`.
- Ekran szybkiego wprowadzania sesji — trzyetapowy stepper z
  [prototypu 011](../wayfinder/tickets/011-prototyp-wprowadzania-sesji.md); tryb zawodów z
  [prototypu 019](../wayfinder/tickets/019-prototyp-ekranu-zawodow.md).
- Kręgosłup celów ze strategią wspinaczkową (CUMULATIVE/THRESHOLD, rok kalendarzowy, narastająco).
- **Migracja z Notion w tym etapie**: import 272 historycznych sesji (2023-08 → 2026-07) przy
  pierwszym uruchomieniu, z całą znaną złożonością danych — ułamkowe „Specjalne", sesje
  zawodów/obcych ścianek bez histogramu, sesje linowe, zepsute pola CZAS, KCAL=0 jako brak
  pomiaru, zmiana skali ścianki ~2026-03 ([przegląd danych 010](../wayfinder/tickets/010-eksport-danych-z-notion.md)).

**Skończone, gdy:** nowa sesja wspina się szybciej niż w Notion, historia 2026 jest zaimportowana,
roczny cel wspinaczkowy pokazuje sensowny stan narastający, a **tabela wspinaczkowa w Notion jest
porzucona** — jedno źródło prawdy.

### Etap 2 — Rozciąganie (MVP, część B) — domyka MVP

Drugi plaster i ten, który dopina brutalne kryterium: rozciąganie z codziennym streakiem,
odtwarzaczem i pushem zastępuje **Bend**. Najwięcej ruchomych części, dlatego drugi, nie pierwszy.

Zakres:
- Model rozciągania/treningów domowych ([003](../wayfinder/tickets/003-model-rozciagania-i-streaka.md)):
  `Exercise`, `Routine`/`RoutineItem`, sesja z odhaczkami, typy `stretching`/`strength`/`hangboard`.
- Seed biblioteki ćwiczeń (Free Exercise DB, public domain) + własne opisy Mateusza; własne
  protokoły hangboard ([research źródeł 005](../wayfinder/tickets/005-research-zrodla-danych.md)).
- Odtwarzacz treningu — „wielki zegar" z
  [prototypu 012](../wayfinder/tickets/012-prototyp-odtwarzacza-treningu.md): Wake Lock, WebAudio
  po geście, wibracje.
- Streak motywacyjny na żywo + cel „95% frekwencji" (frekwencja vs dni kalendarzowe).
- Powiadomienia Web Push ([006](../wayfinder/tickets/006-powiadomienia.md)): `ReminderRule`,
  scheduler z tickiem godzinowym, klucze VAPID/FCM.

**Skończone, gdy:** Mateusz odbywa codzienną rutynę prowadzony przez odtwarzacz lifehub, dostaje
poranny push zamiast z Bend, a streak liczy się w aplikacji. **Bend znika z telefonu** → MVP
osiągnięte: oba nawyki (wspinaczka, rozciąganie) na lifehub, Notion i Bend porzucone.

## Po MVP

Kolejność dobrana od najtańszego i najlepiej wpiętego w cele do najdroższego i najluźniejszego.
Modele wszystkich tych modułów są już rozstrzygnięte na mapie — to sekwencja implementacji, nie
otwarte decyzje projektowe. Wyjątkiem jest Etap 3 (Plan dnia): nie karmi celów, ale idzie
pierwszy z wyboru — jako codzienne narzędzie i fundament powiadomień dla kolejnych modułów.

### Etap 3 — Plan dnia + uogólnione powiadomienia

Następny do realizacji. Dzienna lista Zadań z porannym i wieczornym pushem oraz jeden mechanizm
powiadomień dla wszystkich modułów. Decyzje: mapa
[#100](https://github.com/therrlupardo/lifehub/issues/100) (tickety #101–#108), słownik w
`CONTEXT.md`.

Zakres (kolejność = kolejność issues):
- **Uogólnione powiadomienia:** `NotificationRule` (rodzaj × Rytm × godzina co 15 min) zastępuje
  `ReminderRule` z migracją reguł treningu; scheduler co kwadrans; rejestr dostawców treści per
  rodzaj. Wspólny formularz Przypomnienia z edytorem Rytmu; `/training/reminders` na nowym
  modelu; ekran „Powiadomienia" (karta urządzenia + Własne Przypomnienia).
- **Plan dnia:** Plan, Zadanie, Zadanie cykliczne, Pominięte, Nadrobienie; kafel i baner w
  Kokpicie, ekran planu z osią dni, kreator Wieczornego planowania
  ([prototyp #106](https://github.com/therrlupardo/lifehub/issues/106)), zarządzanie Zadaniami
  cyklicznymi.
- **Odwołanie do rutyny:** Zadanie wskazujące rutynę odhacza się samo po treningu tego dnia.
- **Poranny przegląd i Wieczorne planowanie** jako zwykłe Przypomnienia (domyślnie 7:00 i 21:00),
  ustawiane na ekranie Planu dnia ([prototyp #107](https://github.com/therrlupardo/lifehub/issues/107)).

Plan dnia niczego nie zastępuje — to nowy nawyk, więc kryterium nie jest porzucenie narzędzia.

**Skończone, gdy:** przez 2 tygodnie z rzędu każdy dzień ma Ułożony plan, Poranny przegląd i
Wieczorne planowanie przychodzą o swoich porach, a przypomnienia o rutynach działają na nowym
mechanizmie.

### Etap 4 — Książki

Najtańszy moduł: model gotowy ([007](../wayfinder/tickets/007-model-ksiazek.md)), treść z kaskady
API (Google Books → Biblioteka Narodowa → Open Library, PL+EN), cel roczny „N książek"
(`books.finished {language?, tags?, seriesId?}`) wpina się w kręgosłup bez zmian. Domyka triadę
celów rocznych: wspinaczka + rozciąganie + czytanie.

**Skończone, gdy:** dodajesz książkę po ISBN z autouzupełnieniem, planer priorytetów działa, a cel
roczny czytania liczy się obok pozostałych.

### Etap 5 — Kalorie + waga

Największy i najdroższy w treści blok, świadomie odłożony — najsłabiej połączony z celami (wchodzi
jako narzędzie, nie przez kręgosłup).

- Model kaloryczno-przepisowy ([016](../wayfinder/tickets/016-model-kaloryczny.md)): dziennik
  `DiaryEntry` (produkt OFF / porcja przepisu / szybki wpis), baza przepisów z kcal, porcje z
  mnożnikiem; skan barcode → Open Food Facts (live query + cache).
- Mini-log wagi ([018](../wayfinder/tickets/018-mini-log-wagi.md)): `BodyMeasurement`,
  przypomnienie o ważeniu jako `NotificationRule` z własnym `kind` (np. `weigh-in`) i dostawcą treści
  ([mechanizm powiadomień](notifications.md)).

**Skończone, gdy:** logujesz posiłek szybciej niż w MyFitnessPal (barcode → OFF), waga od dietetyka
trafia do mini-logu, a przypomnienie o ważeniu chodzi.

### Etap 6 — Aktywności nie-wspinaczkowe

Chudy byt `Activity` z workiem `metrics`
([013](../wayfinder/tickets/013-model-treningow-nie-wspinaczkowych.md)); wchodzi przez chęć
statystyk (mecze piłki, bieg, rower), nie przez cele. Strategie `activities.count` i
`activities.metricSum`.

**Skończone, gdy:** rejestrujesz mecz/bieg ręcznie i widzisz statystyki sportu.

### Etap 7 — Strava (odłożona)

Integracja odblokowana dopiero po MVP ([015](../wayfinder/tickets/015-integracja-strava-api.md)),
realnie na końcu kolejki: wymaga backendu z rotacją tokenów i **subskrypcji Strava, której Mateusz
świadomie nie kupuje**. Do rozważenia dopiero, gdy koszt/wartość się zmieni; do tego czasu
metadane treningów wchodzą ręcznie (jak dziś w Notion).

## Podsumowanie sekwencji

| Etap | Zakres | Domyka |
|------|--------|--------|
| 0 | Szkielet chodzący (infra, auth, PWA, pipeline) | Logowanie z ekranu domowego do pustej apki na Pi |
| 1 | Cele + wspinaczka + migracja 272 sesji | Notion porzucony, cel wspinaczkowy liczy się na żywo |
| 2 | Rozciąganie (streak, odtwarzacz, push) | **Bend porzucony → MVP** |
| 3 | Plan dnia + uogólnione powiadomienia | Codzienny Ułożony plan, jeden mechanizm pushy |
| 4 | Książki | Triada celów rocznych kompletna |
| 5 | Kalorie + waga | MyFitnessPal porzucony |
| 6 | Aktywności nie-wspinaczkowe | Statystyki mecze/bieg |
| 7 | Strava (odłożona) | Warunkowo, po zmianie koszt/wartość |
