# Research: `quiz.therr.dev` w nazwanym tunelu i deployu na Pi

Ticket: #137 (mapa #141). Dokument zbiera **fakty**, nie decyzje — decyzje należą do #138
(architektura aplikacji quizu).

## Stan obecny

### Nazwany tunel (#69, commit `f99f2f6`)

- Zmiana dotknęła tylko `docker-compose.yml` i `.env.example`. W repo **nie ma** pliku
  `config.yml` z regułami ingress ani certyfikatu `cert.pem`.
- Serwis `cloudflared` (obraz przypięty: `cloudflare/cloudflared:2026.11.2`) uruchamia
  `tunnel --no-autoupdate run` z `TUNNEL_TOKEN=${CLOUDFLARE_TUNNEL_TOKEN}`. Serwis jest opt-in
  przez `profiles: [tunnel]` (`COMPOSE_PROFILES=tunnel` w `.env` na Pi).
- To tunel **zarządzany zdalnie** (token z Zero Trust → Networks → Tunnels). Konfiguracja tunelu,
  w tym reguły ingress, jest przechowywana w Cloudflare, nie na hoście
  ([tunnel-useful-terms](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/tunnel-useful-terms/)).
  Komentarz w compose: „point the tunnel's Public Hostname to http://web:80”.
- **Dodanie hostname** dla takiego tunelu odbywa się w panelu: „Published application route” =
  subdomena + domena + opcjonalna ścieżka + Service URL
  ([create-remote-tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/)).
  Alternatywą jest API Cloudflare (ta sama konfiguracja zdalna).
- **DNS:** rekord to `CNAME <host> → <UUID-tunelu>.cfargotunnel.com` (proxied)
  ([routing-to-tunnel/dns](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/dns/)).
  Docs opisują ręczne dodanie rekordu w panelu DNS albo `cloudflared tunnel route dns` — to drugie
  wymaga `cert.pem` (tryb lokalny), więc w naszym setupie nie ma zastosowania. Z praktyki: panel
  przy dodawaniu published application route tworzy CNAME sam — strony docs, które sprawdziłem,
  tego wprost nie potwierdzają (**do weryfikacji przy pierwszym dodaniu**).
- Wiele hostname'ów może wskazywać na ten sam tunel (ten sam CNAME target) — jeden kontener
  `cloudflared` obsłuży `lifehub` i `quiz`.

### Docker Compose i deploy na Pi

- `docker-compose.yml`: `postgres` (17-alpine, jedna baza `lifehub`, `schema=public`), `migrate`
  (one-shot Prisma), `api`, `scheduler`, `web` (nginx), `cloudflared`. Kolejność wymuszona
  healthcheckami: postgres → migrate → api/scheduler → web.
- Wszystkie obrazy aplikacji to `ghcr.io/therrlupardo/lifehub-<name>:latest`, arm64. Deploy na Pi:
  `docker compose pull && docker compose up -d` (nic nie buduje się na Pi; `docs/stack.md`).
- `apps/web/Dockerfile`: `nginx:1.29-alpine` + `COPY dist/apps/web/browser` + `apps/web/nginx.conf`.
  Brak `RUN` — obraz składa się na amd64 bez emulacji.
- `apps/web/nginx.conf`: serwuje SPA (`try_files $uri $uri/ /index.html`), `location /api/` →
  `proxy_pass http://api:3000`, nagłówki cache dla `index.html`/assetów. **Lifehub już dziś
  rozwiązuje „SPA + /api na jednym hoście” nginx-em w kontenerze web**, a tunel wskazuje tylko
  `http://web:80`.

### CI (`.github/workflows/ci.yml`)

- Job `quality-gate`: PR → `nx affected -t lint test build typecheck`; main →
  `nx run-many ... --all`, potem upload `dist/` jako artefakt.
- Job `images` (tylko push na main): matrix `api`, `scheduler`, `web`, `migrate` → buildx
  `linux/arm64` z gotowego `dist/`, push do `ghcr.io/<owner>/lifehub-<name>` z tagami `latest` i `sha`.
  Arm64-owe stage'e mają być bez `RUN` (`docs/stack.md` § „Cross-build obrazów arm64”).

## Kroki dodania `quiz.therr.dev`

Lista tego, co trzeba dotknąć — niezależnie od wyboru opcji serwowania niżej.

1. **Aplikacje Nx** w `apps/` (np. `quiz-web`, opcjonalnie `quiz-api`) i — jeśli jest baza —
   osobny schemat Prisma + migracje (np. `libs/quiz-database`), zgodnie z ADR 0002.
2. **Dockerfile** per obraz, wzorowane na `apps/web/Dockerfile` / `apps/api/Dockerfile` /
   `libs/database/Dockerfile` (COPY z `dist/`, bez `RUN` w stage'u arm64).
3. **CI:** dopisać wpisy do matrixa joba `images` (np. `quiz-web`, `quiz-api`, `quiz-migrate`).
   Uwaga: nazwa obrazu jest dziś wymuszona prefiksem `lifehub-${{ matrix.name }}` → obrazy
   wyjdą jako `lifehub-quiz-web` itd., chyba że prefiks zostanie sparametryzowany. Na main
   `quality-gate` buduje `--all`, więc nowe projekty trafią do `dist/` automatycznie.
4. **Compose:** nowe serwisy w `docker-compose.yml` (ta sama sieć compose → `cloudflared`
   widzi je po nazwie). Bez publikowania portu na hoście, chyba że potrzebny dostęp z LAN.
5. **Postgres (jeśli quiz ma API/bazę):** osobny schemat i rola (np. `quiz` / `quiz_app`) w tej
   samej instancji. Obraz `postgres` tworzy tylko jednego użytkownika z `POSTGRES_USER`, więc rola
   i schemat wymagają osobnego kroku (skrypt init w `/docker-entrypoint-initdb.d` działa tylko przy
   pustym wolumenie — na istniejącym `pgdata` na Pi trzeba to zrobić migracją/ręcznie). Osobny
   one-shot `quiz-migrate` z własnym `DATABASE_URL` (`?schema=quiz`).
6. **Tunel (panel Cloudflare):** Zero Trust → Networks → Tunnels → istniejący tunel → dodać
   published application route `quiz.therr.dev` → `http://quiz-web:80` (lub reguły ze ścieżką,
   patrz niżej). Sprawdzić, że powstał CNAME `quiz` → `<UUID>.cfargotunnel.com`. Token i kontener
   `cloudflared` się nie zmieniają.
7. **Deploy:** `docker compose pull && docker compose up -d` na Pi, jak dziś.
8. Dokumentacja: nagłówek `docker-compose.yml`, `.env.example` (nowe zmienne, np. hasło roli
   `quiz_app`), `docs/stack.md`.

## Opcje serwowania SPA + API

Fakty o ingress tunelu
([configuration-file](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/configuration-file/),
[create-remote-tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/)):

- Reguły dopasowują `hostname` (także wildcard `*.therr.dev`) i opcjonalnie `path` — **regex**
  (składnia Go). Ewaluacja od góry, wygrywa pierwsza pasująca; wymagana reguła catch-all na końcu
  (np. `http_status:404`).
- Ścieżka jest **przekazywana bez zmian** (bez strip/rewrite). Przepisanie wymaga URL Rewrite Rules
  na krawędzi Cloudflare albo lokalnego reverse proxy.
- Tunel **nie serwuje plików** — każda reguła wskazuje usługę HTTP. SPA potrzebuje więc i tak
  serwera statycznego z fallbackiem do `index.html` dla `/<slug>`.

**Opcja A — jak lifehub: nginx w `quiz-web` proxuje `/api`.** Tunel: jedna reguła
`quiz.therr.dev` → `http://quiz-web:80`. nginx serwuje SPA (fallback `/<slug>` → `index.html`)
i `location /api/` → `quiz-api:3000`. Gotowy wzorzec w `apps/web/nginx.conf`.

**Opcja B — routing po ścieżce w tunelu.** Dwie reguły dla `quiz.therr.dev`: `path: ^/api/` →
`http://quiz-api:3000`, catch-all hosta → `http://quiz-web:80`. Działa bez proxy w nginx, bo
ścieżka nie jest przepisywana — API musi mieć globalny prefiks `/api` (jak lifehub). nginx (lub
inny serwer statyczny) wciąż jest potrzebny do samego SPA. Konfiguracja routingu żyje wtedy w panelu
Cloudflare, nie w repo.

Wniosek faktograficzny: **osobny reverse proxy (Caddy/Traefik) przed kontenerami nie jest
potrzebny** w żadnej z opcji; kontener ze statycznym serwerem — tak.

**Opcja C — w pełni statyczny build (bez API i bez bazy w runtime).** Quiz tylko wyświetla, więc
dane quizu można wyeksportować do JSON przy buildzie/deployu i dołączyć do bundla SPA
(`assets/quizzes/<slug>.json`). Konsekwencje:

- Znika `quiz-api`, `quiz-migrate`, rola i schemat Postgresa w runtime — znika też publiczny proces
  backendu, więc wymóg ADR 0002 o niedzieleniu procesu jest spełniony trywialnie.
- Hosting C1: jeden kontener nginx `quiz-web` za tym samym tunelem (kroki 1–4, 6–7 bez bazy).
- Hosting C2: **Cloudflare Pages** z custom domain `quiz.therr.dev` — Pages przy braku pliku
  i braku top-level `404.html` serwuje `index.html` (fallback SPA)
  ([serving-pages](https://developers.cloudflare.com/pages/configuration/serving-pages/)). Wtedy quiz
  nie zależy od Pi ani tunelu; potrzebny osobny krok CI (deploy na Pages) zamiast obrazu GHCR.
  Hostname jest wtedy przypisany do Pages, nie do tunelu.
- Otwarte: skąd brać dane do eksportu, skoro mapa zakłada „baza jest źródłem prawdy” (eksport
  wymagałby dostępu CI do bazy na Pi albo commitowania JSON-a do repo — to sprzeczne z
  ustaleniem, że poprawki robi się w bazie). Do rozstrzygnięcia w #138.

## Ograniczenia z ADR 0002

Źródło: `docs/adr/0002-granica-produktu-lifehub.md` (status: Proponowany).

- Quiz to **osobny produkt**: własne aplikacje w `apps/` i **własny obraz w GHCR**.
- **Osobny schemat Postgresa i osobna rola**; rola aplikacji publicznej bez uprawnień do schematu
  lifehuba. Jedna instancja Postgresa na Pi jest dopuszczona („granicą jest rola, nie maszyna”).
- **Osobny schemat Prisma i osobny strumień migracji** → osobny one-shot migrate (dzisiejszy
  `migrate` działa na `schema=public` jako superużytkownik `lifehub`).
- **Publiczne endpointy nie dzielą procesu API z lifehubem** → nie wolno dodać modułu quizu do
  `apps/api`, ani proxować `quiz.therr.dev/api` do kontenera `api`.
- Współdzielone mogą być: biblioteki w `libs/`, pipeline CI → GHCR → Pi.
- ADR wprost wymienia #69 (wiele hostów w tunelu) jako warunek drugiego produktu — spełniony.

## Otwarte kwestie

1. **Czy quiz w ogóle ma runtime'owe API i bazę**, czy wystarczy statyczny build (opcja C)? To
   rozstrzyga połowę kroków (rola, schemat, migrate, `quiz-api`). → #138.
2. **Pi + tunel czy Cloudflare Pages** dla statycznej wersji (zależność od domowego łącza vs.
   osobny kanał deployu i token Pages w sekretach CI).
3. **Nazewnictwo obrazów** — prefiks `lifehub-` w `ci.yml` jest zakodowany na sztywno; zostawić
   (`lifehub-quiz-web`) czy sparametryzować (`quiz-web`).
4. **Tworzenie roli/schematu na istniejącej bazie Pi** — init-skrypt Postgresa nie zadziała na
   istniejącym wolumenie; potrzebny jednorazowy krok (migracja uruchamiana jako superuser czy
   ręczny SQL).
5. **Routing w repo vs. w panelu** — opcja A trzyma routing w `nginx.conf` (wersjonowany),
   opcja B w konfiguracji zdalnej tunelu (niewersjonowana). Ingress zdalnego tunelu nie jest
   nigdzie opisany w repo — warto udokumentować listę hostname'ów (np. w `docs/stack.md`).
6. **Auto-tworzenie CNAME** przez panel przy dodawaniu routingu — potwierdzić przy pierwszym
   dodaniu (docs nie mówią tego wprost).
7. **Zasoby Pi** — każdy dodatkowy kontener Node (`quiz-api`) to RAM; statyczny nginx jest tani.
