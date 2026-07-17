---
id: 008
title: Wybór stacku technologicznego
type: grilling
status: closed
assignee: mateusz
blocked_by: [001, 004, 006]
---

## Pytanie

Zablokowany świadomie: stack ma **wynikać z domeny**, a nie odwrotnie. Trzy rzeczy muszą być znane,
zanim ta decyzja ma sens — kształt kręgosłupa celów (bo to on decyduje, czy potrzebujemy poważnych
agregacji czasowych, czy wystarczy proste zliczanie), koszt integracji ze Stravą (bo tokeny OAuth i
webhooki wymagają backendu, którego inaczej mogłoby nie być) i mechanika powiadomień (bo scheduler
przesądza, czy w ogóle istnieje długo żyjący proces).

> **Aktualizacja 2026-07-13**: wsad ze Stravy rozstrzygnięty inaczej, niż zakładało pytanie —
> integracja wypadła z MVP (decyzja w [014](014-weryfikacja-konta-strava.md), odłożona do
> [015](015-integracja-strava-api.md)). Tokeny OAuth i webhooki **nie wymuszają już backendu**;
> jedynym kandydatem na wymuszenie długo żyjącego procesu zostają powiadomienia (006).

> **Aktualizacja 2026-07-14**: powiadomienia rozstrzygnięte
> ([006](006-powiadomienia.md)) — i **wymuszają długo żyjący backend**: scheduler wewnątrz
> aplikacji (tick co godzinę), Web Push z kluczami VAPID i przechowywaniem subskrypcji.
> Architektury czysto serverless/static odpadają. Pytanie „czy w ogóle potrzebny jest backend"
> jest tym samym rozstrzygnięte — zostaje „jaki".

Ograniczenia już ustalone i nie podlegające dyskusji: **PWA, jeden użytkownik, self-host w Dockerze
na Raspberry Pi / lokalnej maszynie, wystawione tunelem.**

Do rozstrzygnięcia:

- **Frontend**: Mateusz zna Angulara zawodowo (i ma pod niego skille). Czy to argument rozstrzygający,
  czy projekt prywatny jest właśnie miejscem, żeby wziąć coś innego? Uwaga: destination mówi
  „konsolidacja", nie „nauka" — to przechyla szalę ku temu, co znane.
- **Backend**: osobna usługa czy full-stack framework (Next/Nuxt/Analog)? Czy w ogóle potrzebny jest
  osobny backend, skoro użytkownik jest jeden — a jeśli tak, to co go wymusza (tokeny Stravy? cron?).
- **Baza**: Postgres czy SQLite? Przy jednym użytkowniku SQLite jest kuszące (backup = skopiowanie
  pliku), ale ograniczenia mogą zaboleć przy agregacjach celów.
- **ORM/migracje**, sposób budowania, monorepo czy nie.
- **Wydajność na ARM/RPi**: co się w ogóle sensownie kompiluje i uruchamia na Raspberry Pi.
- **Backupy**: gdzie ląduje dump bazy i co się dzieje, gdy karta SD w Pi umrze. (Jeden użytkownik ≠
  dane bez wartości — to lata historii treningowej.)

Wynik: dokument z wyborem i **uzasadnieniem odrzuconych alternatyw**.

## Odpowiedź

Rozstrzygnięte grillowaniem 2026-07-14; pełny dokument z uzasadnieniami odrzuconych alternatyw:
[docs/stack.md](../../docs/stack.md).

- **Frontend: Angular** — znany zawodowo, wsparty skillami agentowymi; destination to konsolidacja,
  nie nauka. Odrzucone: Svelte/Solid (nauka kosztem tempa), React/Next (trzeci ekosystem, SSR
  zbędny).
- **Backend: NestJS jako osobna usługa** — ten sam model mentalny co Angular, `@nestjs/schedule`
  pokrywa scheduler z 006. Odrzucone: Fastify/Hono (konwencje ręcznie), Analog (młody, SSR zbędny).
- **Baza: PostgreSQL** — świadomie wbrew „domyślnemu" SQLite; motywy: zawodowy standard + brak
  ograniczeń na przyszłość. Koszt na RPi zaakceptowany.
- **ORM: Prisma** — deklaratywny schemat czytelny dla agentów, dojrzałe migracje, ARM64 OK.
- **Repo: monorepo Nx** — flagowa para Angular+NestJS, wspólna biblioteka typów domenowych.
- **Build/deploy: GitHub Actions → GHCR** (multi-arch buildx), Pi tylko `pull && up`; nie budujemy
  na Pi. Konsekwencja: repo trafia na GitHuba. Pytanie o ARM rozstrzygnięte: cały stack ma
  oficjalne obrazy/binarki ARM64, nic nie wymaga kompilacji ze źródeł.
- **Ekspozycja: Cloudflare Tunnel**; dostęp chroni **logowanie w aplikacji** (jedno hasło,
  długo żyjąca sesja, guard w NestJS). Odrzucone: Tailscale (stały VPN na telefonie),
  Cloudflare Access (ryzyko blokowania push/manifestu PWA).
- **Backupy: nocny `pg_dump` na dysk USB podpięty do Pi** (planowany też jako domowy dysk
  sieciowy); karta SD przestaje być pojedynczym punktem utraty danych. Furtka: rclone do chmury
  jako off-site później.
