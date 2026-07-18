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
- **Fundament własności wcześnie, moduł kont po MVP.** Multi-user (krąg zaufany) rozpada się na
  tani, przekrojowy *fundament* (`userId` na bytach per-user, model `User` z ownerem) wpięty od
  Etapu 0/1, oraz *moduł kont* (zaproszenia, login per user) świadomie przesunięty za MVP. Robimy
  fundament, póki schemat pusty i retrofit kosztuje zero — patrz
  [ADR 0001](adr/0001-multi-user-krag-zaufany.md).

## Etapy

### Etap 0 — Szkielet chodzący

Najcieńszy możliwy deploy, bez logiki domenowej: pusta aplikacja, która żyje na docelowym
sprzęcie za tunelem. Cel etapu to **odkryć ryzyka hostingu, zanim jest co testować** — tunel,
HTTPS, instalowalność PWA, cały łańcuch CI → GHCR → Pi → `pull && up`.

Zakres:
- Monorepo Nx (Angular front + NestJS API + osobna usługa schedulera), zgodnie z
  [wyborem stacku](stack.md).
- Logowanie hasłem z długą sesją, PostgreSQL + Prisma, pusty schemat.
- **Fundament własności** ([ADR 0001](adr/0001-multi-user-krag-zaufany.md)): model `User` z
  zaseedowanym `owner`, guard dołączający `userId` zalogowanego do żądania, konwencja izolacji
  w zapytaniach. Hasło z env pozostaje na czas MVP (= hasło ownera), ale `sub` tokenu niesie
  realne `owner.id`. To otwiera drogę do modułu kont po MVP bez retrofitu.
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
  `SessionEntry(gradeId?, count)`, format zawodów `CompetitionEntry`. Byty per-user
  (`ClimbingSession`, `SessionEntry`, `CompetitionEntry`, `Goal`) niosą `userId` od pierwszego
  wiersza; `GradeScale` jest w katalogu globalnym (bez `userId`) — patrz
  [ADR 0001](adr/0001-multi-user-krag-zaufany.md).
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
otwarte decyzje projektowe.

### Etap 3 — Książki

Najtańszy moduł: model gotowy ([007](../wayfinder/tickets/007-model-ksiazek.md)), treść z kaskady
API (Google Books → Biblioteka Narodowa → Open Library, PL+EN), cel roczny „N książek"
(`books.finished {language?, tags?, seriesId?}`) wpina się w kręgosłup bez zmian. Domyka triadę
celów rocznych: wspinaczka + rozciąganie + czytanie.

**Skończone, gdy:** dodajesz książkę po ISBN z autouzupełnieniem, planer priorytetów działa, a cel
roczny czytania liczy się obok pozostałych.

### Etap 4 — Kalorie + waga

Największy i najdroższy w treści blok, świadomie odłożony — najsłabiej połączony z celami (wchodzi
jako narzędzie, nie przez kręgosłup).

- Model kaloryczno-przepisowy ([016](../wayfinder/tickets/016-model-kaloryczny.md)): dziennik
  `DiaryEntry` (produkt OFF / porcja przepisu / szybki wpis), baza przepisów z kcal, porcje z
  mnożnikiem; skan barcode → Open Food Facts (live query + cache).
- Mini-log wagi ([018](../wayfinder/tickets/018-mini-log-wagi.md)): `BodyMeasurement`,
  przypomnienie o ważeniu przez `ReminderRule` `kind: WEIGH_IN`.

**Skończone, gdy:** logujesz posiłek szybciej niż w MyFitnessPal (barcode → OFF), waga od dietetyka
trafia do mini-logu, a przypomnienie o ważeniu chodzi.

### Etap 5 — Aktywności nie-wspinaczkowe

Chudy byt `Activity` z workiem `metrics`
([013](../wayfinder/tickets/013-model-treningow-nie-wspinaczkowych.md)); wchodzi przez chęć
statystyk (mecze piłki, bieg, rower), nie przez cele. Strategie `activities.count` i
`activities.metricSum`.

**Skończone, gdy:** rejestrujesz mecz/bieg ręcznie i widzisz statystyki sportu.

### Etap 6 — Strava (odłożona)

Integracja odblokowana dopiero po MVP ([015](../wayfinder/tickets/015-integracja-strava-api.md)),
realnie na końcu kolejki: wymaga backendu z rotacją tokenów i **subskrypcji Strava, której Mateusz
świadomie nie kupuje**. Do rozważenia dopiero, gdy koszt/wartość się zmieni; do tego czasu
metadane treningów wchodzą ręcznie (jak dziś w Notion).

### Etap 7 — Moduł kont (warunkowo, wyzwalany chęcią udostępnienia)

Druga połowa multi-user ([ADR 0001](adr/0001-multi-user-krag-zaufany.md), epik
[#28](https://github.com/therrlupardo/lifehub/issues/28)) — uruchamiana **nie kolejnością, lecz
decyzją**, gdy Mateusz realnie chce kogoś zaprosić. Fundament (`userId`, `User`/owner, guard) jest
już z Etapu 0/1, więc to nadbudowa, nie retrofit.

Zakres (doprecyzowany przy budowie — świadoma mgła):
- Poświadczenia per user (argon2) i sesja per user zamiast hasła z env.
- Zaproszenia: owner generuje token/link, zapraszany ustawia własne hasło. Bez otwartej
  rejestracji, bez resetu (owner regeneruje zaproszenie), role płasko owner/user.
- Kręgosłup i wszystkie zapytania już filtrują po `userId` — bez zmian modelu.
- „Migracja do konta owner" jest trywialna: owner istnieje od Etapu 0, dane mają `userId=owner`.
- **Poza zakresem** (krąg zaufany): RODO/GDPR, onboarding, role ponad owner/user. Wracają dopiero
  przy przerysowaniu celu na produkt publiczny — osobny wysiłek.

**Skończone, gdy:** druga osoba loguje się własnym hasłem z zaproszenia i widzi wyłącznie swoje
dane, a katalog globalny (skale, ćwiczenia, rutyny, przepisy) jest współdzielony.

## Podsumowanie sekwencji

| Etap | Zakres | Domyka |
|------|--------|--------|
| 0 | Szkielet chodzący (infra, auth, **fundament własności `userId`**, PWA, pipeline) | Logowanie z ekranu domowego do pustej apki na Pi |
| 1 | Cele + wspinaczka + migracja 272 sesji | Notion porzucony, cel wspinaczkowy liczy się na żywo |
| 2 | Rozciąganie (streak, odtwarzacz, push) | **Bend porzucony → MVP** |
| 3 | Książki | Triada celów rocznych kompletna |
| 4 | Kalorie + waga | MyFitnessPal porzucony |
| 5 | Aktywności nie-wspinaczkowe | Statystyki mecze/bieg |
| 6 | Strava (odłożona) | Warunkowo, po zmianie koszt/wartość |
| 7 | Moduł kont (multi-user) | Warunkowo, gdy chcesz kogoś zaprosić — druga osoba loguje się i widzi swoje dane |
