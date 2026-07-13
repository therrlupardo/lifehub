---
id: 006
title: Powiadomienia — kanał i mechanika codziennego przypomnienia
type: grilling
status: open
assignee:
blocked_by: []
---

## Pytanie

Codzienne powiadomienia to jedyny wymóg, który wychodzi poza „apka w przeglądarce" i realnie napiera
na architekturę: coś musi się obudzić o ustalonej godzinie i dosięgnąć telefonu, nawet gdy apka jest
zamknięta.

Do rozstrzygnięcia:

- **Kanał**: Web Push (PWA na Androidzie — działa, ale wymaga instalacji na ekranie głównym, kluczy
  VAPID i zgody, którą łatwo cofnąć), bot **Telegram** (trywialny, niezawodny, ale wypycha
  powiadomienia poza aplikację), e-mail (nudny, ale zawsze działa), czy kombinacja?
- **Co dokładnie mówi powiadomienie**? Suche „czas na rozciąganie", czy niesie treść (dzisiejsza
  rutyna, stan streaka, „zostały 2 dni do celu")? To decyduje, czy job powiadamiający musi znać
  domenę, czy tylko godzinę.
- **Kiedy**: stała godzina? Zależna od dnia tygodnia? Wielokrotne przypomnienia, jeśli nie odhaczysz?
  Czy istnieje „już zrobiłem, nie przypominaj"?
- **Kto to odpala**: cron systemowy w kontenerze, scheduler wewnątrz aplikacji, czy osobny worker?
  (Self-host zdejmuje ograniczenia darmowych tierów, więc wybór jest wolny — ale trzeba go podjąć,
  bo wpływa na kształt backendu.)
- Czy powiadomienia dotyczą **tylko rozciągania**, czy również celów rocznych („jesteś 40 km za
  planem")? Jeśli tak, to jest to funkcja kręgosłupa celów, nie modułu rozciągania.
