---
id: 008
title: Wybór stacku technologicznego
type: grilling
status: open
assignee:
blocked_by: [001, 004, 006]
---

## Pytanie

Zablokowany świadomie: stack ma **wynikać z domeny**, a nie odwrotnie. Trzy rzeczy muszą być znane,
zanim ta decyzja ma sens — kształt kręgosłupa celów (bo to on decyduje, czy potrzebujemy poważnych
agregacji czasowych, czy wystarczy proste zliczanie), koszt integracji ze Stravą (bo tokeny OAuth i
webhooki wymagają backendu, którego inaczej mogłoby nie być) i mechanika powiadomień (bo scheduler
przesądza, czy w ogóle istnieje długo żyjący proces).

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
