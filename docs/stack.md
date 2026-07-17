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

Push do repo buduje multi-arch obraz (`docker buildx`, `linux/arm64`) i wypycha do GitHub Container
Registry; na Pi tylko `docker compose pull && up`. Konsekwencja: **repo ląduje na GitHubie** — co
przy okazji otwiera przewidzianą w trackerze migrację wayfindera na Issues.

- **Odrzucone — buildx lokalnie z laptopa:** działa, ale deploy ręczny i przywiązany do jednej
  maszyny.
- **Odrzucone — budowanie na Pi:** build Angulara/Nx na RPi jest bolesny (czas, RAM).

**ARM/RPi — rozstrzygnięcie pytania z ticketu:** cały wybrany stack ma pierwszorzędne wsparcie
ARM64 — oficjalne obrazy Node i Postgresa są multi-arch, Prisma ma binarki `linux-arm64`. Na RPi
4/5 z 64-bitowym OS nic nie wymaga kompilowania ze źródeł; jedyne realne ryzyko (budowanie na Pi)
eliminuje decyzja o CI.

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

## Obraz całości

Docker Compose na RPi: `api` (NestJS + scheduler), `web` (Angular serwowany statycznie),
`postgres`, `cloudflared`, cron backupowy. Obrazy budowane w GitHub Actions, ciągnięte z GHCR.
