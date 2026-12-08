# Stack technologiczny lifehub

Decyzja z ticketu [008 — Wybór stacku technologicznego](../wayfinder/tickets/008-wybor-stacku.md),
rozstrzygnięta 2026-07-14. Ograniczenia wejściowe (nie dyskutowane tutaj): PWA, jeden użytkownik,
self-host w Dockerze na Raspberry Pi za tunelem, długo żyjący backend wymuszony przez scheduler
powiadomień ([006](../wayfinder/tickets/006-powiadomienia.md)).

## Wybrany stack

| Warstwa | Wybór |
|---|---|
| Frontend | **Angular** (PWA, service worker out of the box) |
| Backend | **NestJS** (osobna usługa; `@nestjs/schedule` jako scheduler powiadomień) |
| Baza | **PostgreSQL** (osobny kontener) |
| ORM/migracje | **Prisma** |
| Repo | **Monorepo Nx** — `apps/` (Angular, NestJS) + wspólna biblioteka typów domenowych |
| Build/deploy | **GitHub Actions → GHCR** (multi-arch buildx); na Pi tylko `docker compose pull && up` |
| Ekspozycja | **Cloudflare Tunnel** (kontener `cloudflared` w compose, zero otwartych portów) |
| Dostęp | **Logowanie w aplikacji**: jedno hasło, długo żyjąca sesja (cookie), guard w NestJS |
| Backupy | Nocny `pg_dump` → **dysk USB podpięty do Pi** (docelowo domowy dysk sieciowy) |

## Uzasadnienia i odrzucone alternatywy

### Frontend: Angular

Mateusz zna Angulara zawodowo i ma pod niego skille agentowe (`angular-developer`, `nx-*`) — agenci
piszą kod z gotowym wsparciem. Destination mapy to konsolidacja, nie nauka; minimalizujemy czas do
działającego panelu. PWA jest w Angularze pierwszoklasowe, a Web Push i tak żyje na poziomie service
workera, niezależnie od frameworka.

- **Odrzucone — Svelte/Solid:** mniejszy bundle i frajda z nauki, ale wolniejszy development i brak
  wsparcia skillami. Bundle size przy PWA z cache to problem drugorzędny.
- **Odrzucone — React/Next:** największy ekosystem, ale to trzeci ekosystem do żonglowania obok
  zawodowego Angulara; SSR (główna siła Next) nie jest tu wymaganiem.

### Backend: NestJS jako osobna usługa

Ten sam model mentalny co Angular (DI, moduły, dekoratory), dojrzały, pierwszorzędnie wspierany
w Nx. `@nestjs/schedule` daje cron/interval w procesie — dokładnie mechanikę, której wymaga
scheduler powiadomień z 006. Struktura frameworka pomaga agentom pisać przewidywalny kod.

- **Odrzucone — Fastify/Hono + node-cron:** najchudszy proces na RPi, ale każdą konwencję
  (walidacja, struktura modułów) trzeba by ustalać samemu; ceremonia Nest kosztuje mało, gdy kod
  piszą agenci.
- **Odrzucone — Analog (Angular full-stack):** młody projekt, którego główna wartość (SSR) przy
  jednym użytkowniku za tunelem nie istnieje, a scheduler i tak trzeba by dorobić obok.

### Baza: PostgreSQL

Decyzja świadomie wbrew „domyślnemu" SQLite dla jednego użytkownika. Motywy: **zawodowy standard**
(ten sam silnik co w pracy, zero niespodzianek, wiedza przenosi się w obie strony) i **brak
ograniczeń na przyszłość** (pełny SQL: okna, JSONB, typy — żadnego „SQLite tego nie umie" w połowie
projektu).

- **Odrzucone — SQLite:** kuszące operacyjnie (backup = kopia pliku, zero kontenera i RAM-u,
  a agregacje celów po decyzji [001](../wayfinder/tickets/001-kregoslup-celow.md) to proste sumy,
  które SQLite by uniósł) — ale przegrywa z powyższymi motywami. Koszt Postgresa na RPi
  (~100–200 MB RAM, własna ścieżka backupów) zaakceptowany świadomie.

### ORM: Prisma

Deklaratywny `schema.prisma` czytelny dla agentów, dojrzałe migracje, binarki na `linux-arm64`.
Najmniej pisania przy CRUD-owej domenie lifehuba.

- **Odrzucone — Drizzle:** lżejszy i SQL-first, dobry przy ręcznych agregacjach, ale młodsze
  migracje.
- **Odrzucone — TypeORM:** domyślny w docs NestJS, ale starzejący się, znane bugi, najsłabsze
  migracje z tej trójki.

### Repo: monorepo Nx

Flagowa para Angular+NestJS, generatory, cache budowania, wspólna biblioteka typów domenowych
(kształty strategii celów, DTO histogramu sesji) załatwia kontrakt front↔back bez duplikacji.
Skille `nx-*` w środowisku agentowym czynią koszt konfiguracji bliskim zeru.

- **Odrzucone — npm workspaces:** mniej nadbudowy, ale generatory i graf zależności ręcznie.
- **Odrzucone — dwa foldery bez workspace:** duplikacja typów DTO między frontem a backendem.

### Build i deploy: GitHub Actions → GHCR

Push do repo buduje obraz `linux/arm64` (`docker buildx`) i wypycha do GitHub Container
Registry; na Pi tylko `docker compose pull && up`. Konsekwencja: **repo ląduje na GitHubie** — co
przy okazji otwiera przewidzianą w trackerze migrację wayfindera na Issues.

> Jak dokładnie powstaje ten obraz — i dlaczego nie buduje się pod ARM — rozstrzyga sekcja
> [Cross-build obrazów arm64](#cross-build-obrazów-arm64-dist-z-runnera-amd64-obrazy-tylko-copy).

- **Odrzucone — buildx lokalnie z laptopa:** działa, ale deploy ręczny i przywiązany do jednej
  maszyny.
- **Odrzucone — budowanie na Pi:** build Angulara/Nx na RPi jest bolesny (czas, RAM).

**ARM/RPi — rozstrzygnięcie pytania z ticketu:** cały wybrany stack ma pierwszorzędne wsparcie
ARM64 — oficjalne obrazy Node i Postgresa są multi-arch, Prisma ma binarki `linux-arm64`. Na RPi
4/5 z 64-bitowym OS nic nie wymaga kompilowania ze źródeł; jedyne realne ryzyko (budowanie na Pi)
eliminuje decyzja o CI.

### Cross-build obrazów arm64: `dist` z runnera amd64, obrazy tylko `COPY`

Rozstrzygnięte 2026-07-19, po pomiarze pierwszej działającej wersji CI.

Pierwotna implementacja brała `platforms: linux/arm64` dosłownie: każdy `RUN` każdego stage'u — w
tym pełny `pnpm install` monorepo i `nx build` (webpack, Angular AOT) — wykonywał się pod emulacją
QEMU na runnerze amd64. Pomiar jednego mergu do main: `quality-gate` **1 min**, cztery joby `images`
**14–23 min każdy**, razem **~69 min minut runnera**. Przy 2000 darmowych minut/mies. na repo
prywatnym to ~29 mergów miesięcznie. Dodatkowo `api` i `migrate` budowały ten sam stage `builder`
dwa razy, bo rozdzielały je scope'y cache GHA.

Rozstrzygnięcie wychodzi wprost z akapitu wyżej: skoro **nic nie wymaga kompilowania ze źródeł**, to
nic nie musi być *wykonywane* pod ARM podczas builda. QEMU jest potrzebne do `RUN`, nie do `COPY`.

Docelowy układ:

- `dist/` powstaje **raz**, natywnie na amd64, w jobie `quality-gate`, i jedzie do jobu `images` jako
  artifact. Obrazy nie zawierają stage'u `builder` — są niemal wyłącznie `COPY`.
- Pod emulacją zostaje jedynie `pnpm install --prod` w obrazach `api`/`scheduler`/`migrate` (~12
  paczek czysto JS-owych). `web` nie ma ani jednego `RUN`, więc powstaje bez emulacji. *(Od
  2026-11-14 również ta instalacja idzie natywnie, patrz „Instalacja prod-depów poza emulacją" niżej.)*
- `migrate` przenosi się z `apps/api/Dockerfile` (stage `migrator` dziedziczący po `builder`, czyli
  całe monorepo) do `libs/database/Dockerfile` — do właściciela schematu, z samym Prisma CLI.
- Na main `nx run-many --all` zamiast `affected`: `images` publikuje wszystkie cztery obrazy
  bezwarunkowo, więc `dist/` musi być kompletny niezależnie od tego, co ruszył merge. Na PR-ach
  `affected` zostaje.

Szacowany efekt: **~69 → ~12–15 min** na merge, czyli limit starcza na ~140 mergów zamiast ~29.

- **Cena, świadomie zapłacona:** Dockerfile'e przestają być samowystarczalne — `docker build .`
  wymaga wcześniejszego `nx build`. Akceptowalne, bo `docker-compose.yml` i tak nigdy nie buduje
  lokalnie („pulls prebuilt arm64 images from GHCR, no local building"), ani na Pi, ani na laptopie.
- **Odrzucone — `--platform=$BUILDPLATFORM` na stage'u `builder`:** wystarczyłoby, żeby zabić
  emulację ciężkiej pracy przy zmianie trzech linijek i zachowaniu samowystarczalnych Dockerfile'ów,
  ale zostawia 5 instalacji i 5 buildów monorepo na merge. Sensowne jako krok pośredni, nie jako cel.
- **Odrzucone — hostowane runnery arm64 (`ubuntu-24.04-arm`):** buildowałyby natywnie, ale dla repo
  prywatnego wymagają planu Team/Enterprise.
- **Odrzucone — self-hosted runner na Pi:** minuty za darmo i natywny arm64, ale Cortex-A72 przy
  buildzie Angulara jest prawdopodobnie wolniejszy niż QEMU na runnerze GitHuba, a build lądowałby
  na hoście produkcyjnym. To ta sama decyzja co „odrzucone — budowanie na Pi" wyżej.
- ~~**Odrzucone — instalacja prod-depów na amd64 i `COPY node_modules`**~~ — **przyjęte
  2026-11-14**, patrz niżej.
- **Odrzucone — `affected` przy wyborze budowanych obrazów:** dałoby kolejne ~50–70%, ale wymaga
  dynamicznego `matrix` przez `fromJSON` i poprawnej propagacji zmian z `libs/database` na trzy
  obrazy. Optymalizuje kilka minut, wprowadzając najbardziej kruchy element pipeline'u. Do rozważenia
  dopiero, gdyby liczba obrazów urosła.
**Instalacja prod-depów poza emulacją — dopisane 2026-11-14.** Pozostała „minuta emulacji" okazała
się niestabilna: Node pod QEMU co któryś merge padał w trakcie `pnpm install` z `qemu: uncaught
target signal 4 (Illegal instruction)` (exit 132). Błąd jest losowy, więc rerun zwykle przechodził,
ale job `images` czerwieniał regularnie. Instalacja w obrazach `api`/`scheduler`/`migrate` przeszła do
stage'u `deps` z `FROM --platform=$BUILDPLATFORM` (natywnie na amd64), który celuje w arm64 flagami
`--os linux --cpu arm64 --libc musl`. Stage `runner` na arm64 robi już tylko `COPY`, więc żaden `RUN`
nie wykonuje się pod emulacją i krok `setup-qemu-action` zniknął z CI.

- **Ryzyko z odrzuconej wcześniej opcji, zamknięte strażnikiem:** w stage'u `deps` build pada, jeśli
  w `node_modules` jest jakikolwiek `*.node` albo `binding.gyp`. Pierwsza zależność z natywnymi
  bindingami wywali więc build w CI, głośno, zamiast obrazu, który wywraca się dopiero na Pi.
- **`migrate`:** schema engine Prismy to natywna binarka, ale `PRISMA_CLI_BINARY_TARGETS` każe
  postinstallowi pobrać engine dla celu (`linux-musl-arm64-openssl-3.0.x`), a nie dla hosta builda.
  Wynik zweryfikowany: identyczny katalog `@prisma/engines` jak przy natywnej instalacji na arm64.
  Strażnik dodatkowo sprawdza, czy ta binarka istnieje.
- Przy okazji magazyn pnpm i cache npm zostają w stage'u `deps`, więc `rm -rf` store'u jest zbędny.

**Odchudzanie obrazów — dopisane 2026-07-19,** po skardze na czas `pull` i startu na Pi. Dwie
przyczyny, obie zmierzone: pnpm zostawiał swój magazyn w warstwie obok `node_modules` (~218 MB
odpadu), a `prisma` (CLI) i `typescript` są *opcjonalnymi* peer-deps `@prisma/client`, które pnpm
instaluje domyślnie — wciągając Prisma Studio, pglite i Reacta do obrazu produkcyjnego. Efekt
`--no-optional` + sprzątnięcia magazynu: **pull 201 → 86 MB** dla api/scheduler. Osobno skrócone
interwały healthchecków w compose (pierwszy check dopiero po `interval`): **18–19 s → 13 s** do pełnej
gotowości, mierzone trzykrotnie.

- **Odrzucone — wycinanie kompilatorów zapytań innych baz** z `@prisma/client/runtime` (pakiet wozi
  postgresql, mysql, sqlite, sqlserver, cockroachdb; używamy jednej). Dałoby pull 86 → 66 MB, ale to
  kasowanie plików wewnątrz cudzego pakietu po wzorcu nazwy. Nie ma wspieranej opcji Prismy, która by
  to załatwiła — `compilerBuild = "fast" | "small"` wybiera wariant, nie providera, i dotyczy
  generowania, a nie pakowania.
- **Odrzucone — przycięcie obrazu `migrate`** (121 MB, najgrubszy z czwórki). `prisma migrate deploy`
  potrzebuje tylko `@prisma/engines`; Studio, `@prisma/dev`, pglite i chart.js to **zwykłe**
  zależności pakietu `prisma`, więc `--omit=optional` ich nie rusza. Wycięcie dałoby ~45%, ale to
  jedyny obraz, którego awaria jest cicha: brak pliku potrzebnego w rzadkiej ścieżce (`migrate
  resolve` po nieudanej migracji) ujawni się, gdy baza na Pi jest w połowie zmigrowana.
- **Odrzucone — migracje czystym SQL-em przez `psql`** zamiast Prisma CLI (obraz zszedłby do ~30 MB).
  Wymaga własnej implementacji księgowania w `_prisma_migrations` — przenosi ryzyko z „brakujący
  plik" na „własna kontrola wersji schematu". Nie przy jednej bazie i jednym użytkowniku.
- **Odrzucone (na teraz) — Nx Cloud:** plan Hobby byłby darmowy przy obecnym wolumenie (50 000
  kredytów/mies., 500 kredytów za CI Pipeline Execution → 100 runów; robimy ~25–30). Ale remote cache
  przyspiesza `quality-gate`, który trwa minutę, przy 69 minutach leżących obok. To wygoda, nie lek
  na koszty — wracamy do tematu, gdy `quality-gate` zacznie realnie boleć.

### Ekspozycja: Cloudflare Tunnel + logowanie w aplikacji

Cloudflare Tunnel (darmowy, kontener `cloudflared` w compose, własna domena, zero otwartych portów
na routerze) — potwierdzenie „np." z ustaleń wejściowych mapy. Apka jest przez to publicznie
osiągalna, więc chroni ją **logowanie w aplikacji**: jedno hasło, długo żyjąca sesja w cookie,
guard w NestJS. Pełna kontrola; service worker i Web Push działają bez przeszkód.

- **Odrzucone — Tailscale:** najbezpieczniej, ale telefon musiałby stale trzymać VPN.
- **Odrzucone — Cloudflare Access (samodzielnie lub jako druga warstwa):** zero kodu auth w apce,
  ale ryzyko blokowania endpointów push/manifestu PWA i tarcie przy codziennym użyciu.

### Backupy: nocny pg_dump na dysk USB przy Pi

Do Pi zostanie podpięty dysk USB (docelowo także jako domowy dysk sieciowy — zdjęcia, ogólny
backup). Nocny `pg_dump` z crona ląduje tam z retencją; śmierć karty SD nie rusza danych, bo baza
i dumpy żyją na osobnym nośniku. Furtka na później: dorzucenie `rclone` do chmury jako kopii
off-site (pożar/kradzież zabiera dziś oryginał i kopię naraz) — bez zobowiązania w tym planie.

- **Odrzucone — wyłącznie chmura (rclone/B2/Drive):** dysk USB i tak powstanie na inne potrzeby;
  chmura zostaje jako opcjonalne wzmocnienie, nie fundament.

### Quiz piłkarski: osobny schemat, rola i trzy kontenery

Quiz na ekranie (#138, [ADR 0002](adr/0002-granica-produktu-lifehub.md)) to osobny produkt w tej
samej instancji Postgresa: schemat `quiz`, rola `quiz` (właściciel schematu, bez uprawnień do
`public`), własne migracje (`libs/quiz-database`). W compose: `quiz-migrate` (one-shot) →
`quiz-api` (NestJS, tylko odczyt `GET /api/quizzes/:slug`) → `quiz-host` (nginx: SPA + `/api/` →
`quiz-api:3000`, na hoście port `QUIZ_WEB_PORT`, domyślnie 8081).

**Tunel** (Zero Trust → Networks → Tunnels → istniejący tunel → published application routes):

| Host             | Usługa                |
| ---------------- | --------------------- |
| domena lifehuba  | `http://web:80`       |
| `quiz.therr.dev` | `http://quiz-host:80` |

**Rola i schemat na Pi — jednorazowo, przed pierwszym `up` z quizem.** Init-skrypt
(`docker/postgres-init/`) działa tylko na pustym wolumenie, więc na istniejącym `pgdata` trzeba
to zrobić ręcznie jako superuser:

```sh
docker compose exec postgres psql -U lifehub -d lifehub
```

```sql
CREATE ROLE quiz LOGIN PASSWORD '<QUIZ_POSTGRES_PASSWORD z .env>';
CREATE SCHEMA quiz AUTHORIZATION quiz;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
```

Hasło to samo, co `QUIZ_POSTGRES_PASSWORD` w `.env` na Pi (compose składa z niego
`QUIZ_DATABASE_URL`). Lokalnie init-skrypt z `docker-compose.dev.yml` robi to samo z hasłem
`quiz` — na istniejącym lokalnym wolumenie też trzeba to wykonać ręcznie.

**Import treści.** Pytania nie trafiają do repo (jest publiczne): `tools/quiz-import` generuje
lokalny plik SQL poza repo (#139), który na Pi wykonuje się jako rola `quiz`, bez wystawiania
portu Postgresa:

```sh
ssh pi 'cd lifehub && docker compose exec -T postgres psql -U quiz -d lifehub -v ON_ERROR_STOP=1' < import.sql
```

## Obraz całości

Docker Compose na RPi: `api` (NestJS + scheduler), `web` (Angular serwowany statycznie),
`postgres`, `cloudflared`, cron backupowy. Obrazy budowane w GitHub Actions, ciągnięte z GHCR.
