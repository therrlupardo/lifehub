---
id: 016
title: Architektura dwóch aplikacji i wpięcie w lifehuba
type: grilling
status: open
assignee:
blocked_by: [002, 004]
---

## Pytanie

Jak **fizycznie** rozkłada się moduł na monorepo Nx, bazę i deploy — przy ustaleniu, że kreator jest
modułem lifehuba (za logowaniem), a gra to osobna, publiczna aplikacja.

Do rozstrzygnięcia:

- **Projekty w Nx** — ile aplikacji i bibliotek. Czy backend to nowa usługa NestJS, czy moduł
  w istniejącej. Co jest wspólne (model domeny, klient bazy piłkarskiej, kontrakty typów pytań),
  a co osobne.
- **Baza** — ten sam Postgres co lifehub w osobnym schemacie, czy osobna instancja. Baza piłkarska
  (nadpisywana przy imporcie) vs dane quizowe (trwałe) — czy dzielą schemat.
- **Granica publiczne/prywatne.** Publiczna aplikacja nie może dotknąć niczego z lifehuba. Jak to
  jest wymuszone: osobny serwis, osobny zestaw endpointów, reguły zależności w Nx (tagi/lint)?
- **Auth.** Kreator — istniejące logowanie lifehuba (hasło, długa sesja). Gra — brak auth,
  tożsamość to kod rozgrywki + nick. Co jest kluczem sesji uczestnika i jak długo żyje.
- **Deploy i hosting.** Lifehub siedzi za Cloudflare Tunnel na Pi. Czy publiczna gra siada obok
  (i czy tunel to udźwignie przy kilkunastu połączeniach live), czy potrzebuje innego miejsca.
  Osobny obraz w GHCR, osobny wpis w `docker-compose`.
- **Nadużycia.** Publiczny endpoint w internecie: rate limiting, wygasanie kodów, brak możliwości
  wyliczenia cudzej rozgrywki. Ile z tego jest realnym ryzykiem przy quizie dla znajomych.
- **Wpięcie w roadmapę lifehuba** — moduł quizowy nie karmi kręgosłupa celów, więc nie należy do
  MVP lifehuba. Gdzie siada względem [etapów 0–6](../../../docs/roadmap.md): po MVP, równolegle,
  czy jako niezależny tor.

## Odpowiedź
