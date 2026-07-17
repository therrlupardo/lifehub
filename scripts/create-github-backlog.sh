#!/usr/bin/env bash
# Tworzy backlog implementacyjny lifehub jako Milestones + Issues na GitHubie.
# Źródło prawdy: docs/roadmap.md + wayfinder/tickets/*. Skrypt jest IDEMPOTENTNY:
# milestone/label/issue o tej samej nazwie/tytule → pomijany (bez duplikatów).
# Bezpiecznie uruchamiać wielokrotnie. Bodies w quoted-heredoc (literalne, bez ryzyka quotingu).
set -euo pipefail
export PATH="/opt/homebrew/bin:$PATH"

REPO="therrlupardo/lifehub"

echo "== Sprawdzam auth =="
gh auth status >/dev/null 2>&1 || { echo "BŁĄD: brak logowania. Uruchom: gh auth login"; exit 1; }

# --- LABELE ---
mklabel() { gh label create "$1" --color "$2" --description "$3" --repo "$REPO" 2>/dev/null && echo "  + label $1" || echo "  = label $1 (jest)"; }
echo "== Labele =="
mklabel "mvp"                  "B60205" "Zakres MVP (Etap 0–2)"
mklabel "typ:infra"           "0E8A16" "Infrastruktura / platforma"
mklabel "typ:model"           "1D76DB" "Model domeny + API"
mklabel "typ:ui"              "5319E7" "Ekran / komponent UI"
mklabel "typ:migracja"        "D93F0B" "Import / migracja danych"
mklabel "typ:seed"            "FBCA04" "Seed danych bazowych"
mklabel "typ:epik"            "C5DEF5" "Epik etapu (do rozbicia później)"
mklabel "obszar:platforma"    "BFD4F2" "Platforma, hosting, pipeline"
mklabel "obszar:cele"         "BFD4F2" "Kręgosłup celów"
mklabel "obszar:wspinaczka"   "BFD4F2" "Moduł wspinaczkowy"
mklabel "obszar:rozciaganie"  "BFD4F2" "Rozciąganie / treningi domowe"
mklabel "obszar:powiadomienia" "BFD4F2" "Powiadomienia push"

# --- MILESTONES (etapy) ---
ensure_milestone() {
  local title="$1" desc="$2" num
  num=$(gh api "repos/${REPO}/milestones?state=all" --jq ".[] | select(.title==\"${title}\") | .number" 2>/dev/null | head -1)
  if [[ -z "$num" ]]; then
    num=$(gh api "repos/${REPO}/milestones" -f title="$title" -f description="$desc" --jq '.number')
    echo "  + milestone [$num] $title"
  else
    echo "  = milestone [$num] $title (jest)"
  fi
}
echo "== Milestones =="
ensure_milestone "Etap 0 — Szkielet chodzący" \
  "Najcieńszy deploy bez logiki. SKOŃCZONE, GDY: z ikony na ekranie domowym otwierasz pustą apkę, logujesz się, a obraz przyjechał na Pi pełnym pipelinem."
ensure_milestone "Etap 1 — Cele + wspinaczka (MVP-A)" \
  "Pierwszy pionowy plaster. SKOŃCZONE, GDY: nowa sesja wspina się szybciej niż w Notion, historia 2026 zaimportowana, cel roczny liczy się na żywo, tabela wspinaczkowa w Notion porzucona."
ensure_milestone "Etap 2 — Rozciąganie (MVP-B)" \
  "Domyka MVP. SKOŃCZONE, GDY: codzienna rutyna prowadzona przez odtwarzacz lifehub, poranny push zamiast z Bend, streak w aplikacji. Bend znika z telefonu."
ensure_milestone "Etap 3 — Książki" \
  "Po MVP. SKOŃCZONE, GDY: dodajesz książkę po ISBN z autouzupełnieniem, planer priorytetów działa, cel roczny czytania liczy się obok pozostałych."
ensure_milestone "Etap 4 — Kalorie + waga" \
  "Po MVP. SKOŃCZONE, GDY: logujesz posiłek szybciej niż w MyFitnessPal (barcode → OFF), waga trafia do mini-logu, przypomnienie o ważeniu chodzi."
ensure_milestone "Etap 5 — Aktywności nie-wspinaczkowe" \
  "Po MVP. SKOŃCZONE, GDY: rejestrujesz mecz/bieg ręcznie i widzisz statystyki sportu."
ensure_milestone "Etap 6 — Strava (odłożona)" \
  "Warunkowo po MVP, gdy koszt/wartość się zmieni. Wymaga subskrypcji Strava, której świadomie nie kupujemy."

# --- ISSUES ---  mkissue <milestone> <"labels"> <tytuł>   (body na stdin)
mkissue() {
  local ms="$1" labels="$2" title="$3" body existing
  body=$(cat)
  existing=$(gh issue list --repo "$REPO" --state all --search "\"$title\" in:title" \
             --json title --jq ".[] | select(.title==\"$title\") | .title" 2>/dev/null | head -1)
  if [[ -n "$existing" ]]; then echo "  = issue: $title (jest)"; return; fi
  gh issue create --repo "$REPO" --title "$title" --body "$body" \
     --milestone "$ms" $(printf -- '--label %q ' ${labels//,/ }) >/dev/null
  echo "  + issue: $title"
}

E0="Etap 0 — Szkielet chodzący"
E1="Etap 1 — Cele + wspinaczka (MVP-A)"
E2="Etap 2 — Rozciąganie (MVP-B)"

echo "== Etap 0 =="
mkissue "$E0" "mvp,typ:infra,obszar:platforma" "Szkielet monorepo Nx (Angular + NestJS API + scheduler)" <<'EOF'
## Cel
Pusta, uruchamialna struktura monorepo zgodna z wyborem stacku (ticket 008).

## Zakres
- Workspace Nx z trzema projektami: front Angular, API NestJS, **osobna usługa schedulera**.
- Współdzielone biblioteki (typy domeny) między front a API.
- Podstawowy lint/format/test-runner, tak by `nx run-many` przechodził na pustych projektach.

## Zależności
Pierwsze zadanie etapu 0 — nic go nie blokuje.

Źródło: docs/stack.md, wayfinder/tickets/008-wybor-stacku.md
EOF

mkissue "$E0" "mvp,typ:infra,obszar:platforma" "PostgreSQL + Prisma — połączenie i pusty schemat" <<'EOF'
## Cel
API łączy się z PostgreSQL przez Prisma; migracje działają na pustym schemacie.

## Zakres
- PostgreSQL w docker-compose (dev + prod).
- Prisma zainicjowany, `prisma migrate` przechodzi, pusty (lub minimalny) schemat.
- Konfiguracja połączenia przez zmienne środowiskowe.

## Zależności
Blokowane przez: szkielet monorepo Nx.

Źródło: docs/stack.md
EOF

mkissue "$E0" "mvp,typ:infra,obszar:platforma" "Logowanie hasłem z długą sesją" <<'EOF'
## Cel
Jednoużytkownikowy login (hasło) z długo żyjącą sesją — bez multi-tenancy, bez onboardingu.

## Zakres
- Endpoint logowania hasłem, sesja/token o długim czasie życia.
- Guard chroniący API; front przechowuje sesję i odblokowuje apkę po zalogowaniu.
- Brak rejestracji/resetów — jeden użytkownik.

## Zależności
Blokowane przez: PostgreSQL + Prisma.

Źródło: docs/stack.md
EOF

mkissue "$E0" "mvp,typ:infra,obszar:platforma" "Powłoka PWA instalowalna (manifest, service worker, ikona)" <<'EOF'
## Cel
Pusta powłoka PWA instalowalna z ekranu głównego telefonu.

## Zakres
- Web app manifest, ikony, service worker (podstawowy cache powłoki).
- Instalowalność zweryfikowana na Pixel 8 Pro.
- Placeholder na push (VAPID dojdzie w etapie 2).

## Zależności
Blokowane przez: szkielet monorepo Nx.

Źródło: docs/roadmap.md
EOF

mkissue "$E0" "mvp,typ:infra,obszar:platforma" "Konteneryzacja — Dockerfile'y (front, API, scheduler) + docker-compose" <<'EOF'
## Cel
Cały stos startuje jednym `docker compose up`.

## Zakres
- Dockerfile dla frontu, API i schedulera.
- docker-compose spinający front + API + scheduler + PostgreSQL.
- Wariant prod gotowy pod Pi (obrazy z GHCR w kolejnym zadaniu).

## Zależności
Blokowane przez: szkielet monorepo Nx, PostgreSQL + Prisma.

Źródło: docs/stack.md
EOF

mkissue "$E0" "mvp,typ:infra,obszar:platforma" "Pipeline CI — GitHub Actions → GHCR" <<'EOF'
## Cel
Push na main buduje obrazy i publikuje je do GHCR (na Pi tylko `pull && up`).

## Zakres
- Workflow GitHub Actions: build + test + budowa obrazów Docker.
- Publikacja obrazów do GitHub Container Registry.
- Tagowanie obrazów (np. sha + latest).

## Zależności
Blokowane przez: konteneryzacja.

Źródło: docs/stack.md
EOF

mkissue "$E0" "mvp,typ:infra,obszar:platforma" "Deploy na Pi + Cloudflare Tunnel" <<'EOF'
## Cel
Aplikacja żyje na docelowym sprzęcie za tunelem, po HTTPS — realizuje kryterium etapu 0.

## Zakres
- Na Pi: `docker compose pull && up` ściąga obrazy z GHCR.
- Cloudflare Tunnel + HTTPS, publiczny adres.
- Weryfikacja: login z telefonu z ikony na ekranie domowym do pustej apki.

## Zależności
Blokowane przez: pipeline CI → GHCR, logowanie hasłem, powłoka PWA.

Źródło: docs/stack.md
EOF

mkissue "$E0" "mvp,typ:infra,obszar:platforma" "Nocny backup pg_dump na dysk USB" <<'EOF'
## Cel
Codzienny zrzut bazy na dysk USB podpięty do Pi.

## Zakres
- Cron/scheduler odpalający `pg_dump` co noc na dysk USB.
- Rotacja/retencja zrzutów.

## Zależności
Blokowane przez: deploy na Pi.

Źródło: docs/stack.md
EOF

echo "== Etap 1 =="
mkissue "$E1" "mvp,typ:model,obszar:cele" "Kręgosłup celów — model i silnik postępu (CUMULATIVE/THRESHOLD)" <<'EOF'
## Cel
Serce produktu: roczny cel mierzy postęp z dowolnego modułu przez **wirtualny strumień wkładów** (strategie czytają tabele modułów, bez fizycznego logu zdarzeń).

## Zakres
- `GoalDefinition` + dwa kształty celu: CUMULATIVE i THRESHOLD.
- Silnik liczący na żywo: rok kalendarzowy, narastająco, zamrożenie na koniec roku.
- Rejestr strategii (jeden cel = jedno źródło); pseudo-moduł `manual_entries` dla celów ręcznych.
- API zwracające stan celu; **bez UI** (osobne zadanie).

## Zależności
Blokowane przez: PostgreSQL + Prisma. Pierwszy plaster domenowy — inne moduły podpinają się do tego kręgosłupa.

Źródło: wayfinder/tickets/001-kregoslup-celow.md
EOF

mkissue "$E1" "mvp,typ:model,obszar:wspinaczka" "Model wspinaczki i skal trudności + strategia celu" <<'EOF'
## Cel
Pionowy plaster: model wspinaczki przez cały stos (baza → API) + wpięcie w kręgosłup celów.

## Zakres
- `GradeScale` (drabina rank + label, bez półstopni) + seed skal: francuska, Font, Murall 1–9, Problem 1–10.
- Histogram `SessionEntry(gradeId?, count)`; „Specjalne" = gradeId NULL; boulder/lina jednym bytem z polem `discipline`.
- `CompetitionEntry` (format zawodów — checkboxy, bez „Specjalne").
- Strategia wspinaczkowa dla celu (CUMULATIVE/THRESHOLD, filtr trudności przypięty do jednej skali).
- Druga encja czas/kcal z opcjonalnym linkiem.

## Zależności
Blokowane przez: kręgosłup celów.

Źródło: wayfinder/tickets/002-model-sesji-wspinaczkowej.md, wayfinder/tickets/017-model-skal-trudnosci.md
EOF

mkissue "$E1" "mvp,typ:ui,obszar:wspinaczka" "Ekran szybkiego wprowadzania sesji wspinaczkowej (stepper 3-krokowy)" <<'EOF'
## Cel
Nowa sesja wpisywana szybciej niż w Notion — wg prototypu 011.

## Zakres
- Krok 1: kiedy / dyscyplina / skala (pamięć ostatniego treningu, dowolna data wstecz).
- Krok 2: lista dróg ze stepperami −/+ bez metadanych.
- Krok 3: metadane (czas HH:MM:SS) + podsumowanie-histogram; wpis powstaje **po** treningu.

## Zależności
Blokowane przez: model wspinaczki i skal trudności.

Źródło: wayfinder/tickets/011-prototyp-wprowadzania-sesji.md
EOF

mkissue "$E1" "mvp,typ:ui,obszar:wspinaczka" "Tryb zawodów — ekran sesji (pasek poziomu)" <<'EOF'
## Cel
Osobny tryb sesji dla zawodów wg prototypu 019.

## Zakres
- Segment Trening/Zawody + panel konfiguracji formatu (zony 1–2, flashe, liczba dróg).
- Wynik drogi = jeden poziom na drabince: nic < zona [< zona 2] < top [< flash]; tap wypełnia „do szczebla" (kaskada egzekwowana w UI).
- Liczniki na żywo u góry kroku 2; topy liczą się do `ascents` bez stopnia.

## Zależności
Blokowane przez: ekran szybkiego wprowadzania sesji (wspólny krok 3 i model `CompetitionEntry`).

Źródło: wayfinder/tickets/019-prototyp-ekranu-zawodow.md
EOF

mkissue "$E1" "mvp,typ:ui,obszar:cele" "Widok celu rocznego — stan narastający na dashboardzie" <<'EOF'
## Cel
Cel wspinaczkowy pokazuje sensowny stan narastający — pierwszy widoczny moment przewagi kręgosłupa celów.

## Zakres
- Kafel/widok celu na dashboardzie: postęp narastająco vs próg/cel.
- Odczyt na żywo z silnika celów.

## Zależności
Blokowane przez: kręgosłup celów, model wspinaczki (strategia celu).

Źródło: wayfinder/tickets/001-kregoslup-celow.md
EOF

mkissue "$E1" "mvp,typ:migracja,obszar:wspinaczka" "Migracja 272 sesji wspinaczkowych z Notion" <<'EOF'
## Cel
Import całej historii (2023-08 → 2026-07) z całą znaną złożonością danych — po migracji tabela w Notion zostaje porzucona.

## Zakres — pułapki danych (z przeglądu 010):
- 272 sesje; ułamkowe „Specjalne" (np. 22.5 = topy+zona).
- Sesje zawodów/obcych ścianek bez histogramu; sesje linowe w tej samej tabeli.
- Zepsute pola CZAS (tekstowe, anomalie); KCAL=0 = brak pomiaru (nie zero).
- Zmiana skali ścianki ~2026-03 (Murall przemapowany).
- Eksport z Notion wykonuje się **przy migracji** (nie ma snapshotu z etapu planowania).

## Zależności
Blokowane przez: model wspinaczki i skal trudności.

Źródło: wayfinder/tickets/010-eksport-danych-z-notion.md
EOF

echo "== Etap 2 =="
mkissue "$E2" "mvp,typ:model,obszar:rozciaganie" "Model rozciągania i treningów domowych (Exercise, Routine, sesja)" <<'EOF'
## Cel
Model modułu rozciągania/treningów domowych przez cały stos.

## Zakres
- `Exercise` (z opisem i opcjonalnymi zdjęciami/grafikami); typy stretching/strength/hangboard.
- `Routine`/`RoutineItem` — dawka w RoutineItem, nie w ćwiczeniu.
- Sesja = wykonanie z odhaczkami per pozycja (referencja, nie kopia); dzień = data rozpoczęcia.

## Zależności
Blokowane przez: kręgosłup celów (etap 1).

Źródło: wayfinder/tickets/003-model-rozciagania-i-streaka.md
EOF

mkissue "$E2" "mvp,typ:seed,obszar:rozciaganie" "Seed biblioteki ćwiczeń (Free Exercise DB) + własne opisy" <<'EOF'
## Cel
Wypełnić bibliotekę ćwiczeń treścią — wartość modułu leży w treści, nie w kodzie.

## Zakres
- Seed z Free Exercise DB (public domain, ~123 ćwiczenia ze zdjęciami, po angielsku).
- Miejsce na własne opisy Mateusza + własne protokoły hangboard (brak otwartej bazy).

## Zależności
Blokowane przez: model rozciągania.

Źródło: wayfinder/tickets/005-research-zrodla-danych.md
EOF

mkissue "$E2" "mvp,typ:ui,obszar:rozciaganie" "Odtwarzacz treningu — „wielki zegar” (Wake Lock, WebAudio)" <<'EOF'
## Cel
Auto-stoper prowadzący przez sesję, zastępujący Bend — wg prototypu 012.

## Zakres
- Ekran = kolor fazy + ogromne cyfry, 3 przyciski ikonowe (wstecz/pauza/dalej), licznik do końca w nagłówku.
- Powtórzenia zaliczane jawnie; brak przycisku „Zakończ" (porzucenie = wyjście).
- Wsad PWA: Wake Lock obowiązkowy, WebAudio po geście, wibracje tylko Android.

## Zależności
Blokowane przez: model rozciągania.

Źródło: wayfinder/tickets/012-prototyp-odtwarzacza-treningu.md
EOF

mkissue "$E2" "mvp,typ:model,obszar:rozciaganie" "Streak motywacyjny + cel 95% frekwencji rozciągania" <<'EOF'
## Cel
Codzienny streak na żywo + roczny cel frekwencji, domykający triadę codziennego nawyku.

## Zakres
- Streak motywacyjny liczony na żywo, osobno od celów.
- Cel „95%" = frekwencja pełnych treningów vs dni kalendarzowe (bez harmonogramu/rest days/zamrożeń).

## Zależności
Blokowane przez: model rozciągania, kręgosłup celów.

Źródło: wayfinder/tickets/003-model-rozciagania-i-streaka.md
EOF

mkissue "$E2" "mvp,typ:infra,obszar:powiadomienia" "Powiadomienia Web Push (ReminderRule, scheduler, VAPID)" <<'EOF'
## Cel
Poranny push zamiast z Bend — domyka kryterium MVP.

## Zakres
- `ReminderRule` (rutyna + maska dni + pełna godzina), byt czysto powiadomieniowy.
- Kanał: wyłącznie Web Push (Pixel 8 Pro, FCM, klucze VAPID); treść minimalna (nazwa rutyny, tap → odtwarzacz).
- „Głupi cron": scheduler z tickiem godzinowym (usługa jako długo żyjący proces), bez tłumienia i ponawiania.

## Zależności
Blokowane przez: odtwarzacz treningu (tap → odtwarzacz), usługa schedulera z etapu 0.

Źródło: wayfinder/tickets/006-powiadomienia.md
EOF

echo "== Etapy 3–6 (epiki) =="
mkissue "Etap 3 — Książki" "typ:epik" "Etap 3 (epik): Książki" <<'EOF'
## Epik etapu — do rozbicia na zadania, gdy MVP się domknie.
Model gotowy; to sekwencja implementacji, nie otwarte decyzje.

## Zakres
- Model planera książek: `Book` + `Reading` (stany, bez stron; daty na Reading; DISTINCT bookId w roku).
- Treść z kaskady API: Google Books → API Biblioteki Narodowej → Open Library (PL+EN), dodawanie po ISBN.
- Planer = przestawialna kolejka priorytetów.
- Cel roczny `books.finished {language?, tags?, seriesId?}` wpina się w kręgosłup — domyka triadę celów.

## SKOŃCZONE, GDY
Dodajesz książkę po ISBN z autouzupełnieniem, planer priorytetów działa, cel roczny czytania liczy się obok pozostałych.

Źródło: wayfinder/tickets/007-model-ksiazek.md
EOF

mkissue "Etap 4 — Kalorie + waga" "typ:epik" "Etap 4 (epik): Kalorie + waga" <<'EOF'
## Epik etapu — do rozbicia na zadania po MVP.
Największy blok treści; wchodzi jako narzędzie, nie przez kręgosłup celów.

## Zakres
- Model kaloryczno-przepisowy: dziennik `DiaryEntry` (produkt OFF / porcja przepisu / szybki wpis), baza przepisów z kcal, porcje z mnożnikiem, kcal/makro snapshotowane przy logowaniu.
- Skan barcode → Open Food Facts (live query + cache, bez pełnych zrzutów).
- Mini-log wagi: `BodyMeasurement` (waga + opcjonalny skład), przypomnienie o ważeniu przez `ReminderRule` kind: WEIGH_IN.

## SKOŃCZONE, GDY
Logujesz posiłek szybciej niż w MyFitnessPal (barcode → OFF), waga trafia do mini-logu, przypomnienie o ważeniu chodzi.

Źródło: wayfinder/tickets/016-model-kaloryczny.md, wayfinder/tickets/018-mini-log-wagi.md
EOF

mkissue "Etap 5 — Aktywności nie-wspinaczkowe" "typ:epik" "Etap 5 (epik): Aktywności nie-wspinaczkowe" <<'EOF'
## Epik etapu — do rozbicia na zadania po MVP.
Wchodzi przez chęć statystyk (mecze piłki, bieg, rower), nie przez cele.

## Zakres
- Chudy byt `Activity` (bieg/rower/piłka/kajak) z workiem JSON `metrics`, którego klucze definiuje rejestr sportów w kodzie (enum, nie tabela).
- Strategie `activities.count {sportType?}` i `activities.metricSum {metric, sportType?}`.
- `source: MANUAL | IMPORT` bez budowy pod import.

## SKOŃCZONE, GDY
Rejestrujesz mecz/bieg ręcznie i widzisz statystyki sportu.

Źródło: wayfinder/tickets/013-model-treningow-nie-wspinaczkowych.md
EOF

mkissue "Etap 6 — Strava (odłożona)" "typ:epik" "Etap 6 (epik): Strava (odłożona)" <<'EOF'
## Epik etapu — WARUNKOWY, uruchamiany dopiero gdy koszt/wartość się zmieni.
Wymaga backendu z rotacją tokenów i **subskrypcji Strava, której świadomie nie kupujemy**. Do tego czasu metadane treningów wchodzą ręcznie.

## Zakres (gdy odblokowany)
- Aplikacja API Strava (rotujące tokeny), polling cronem jako plan B wobec webhooków.
- Import aktywności (czas/kcal/HR z Garmina; RockClimbing, Soccer); wellness do Stravy nie trafia.
- Wpięcie w `source: IMPORT` istniejących modeli.

## SKOŃCZONE, GDY
Warunkowo — po świadomej decyzji o subskrypcji.

Źródło: wayfinder/tickets/015-integracja-strava-api.md, wayfinder/tickets/004-research-strava-garmin.md
EOF

echo ""
echo "== GOTOWE =="
gh issue list --repo "$REPO" --state open --limit 40
