---
id: 006
title: Powiadomienia — kanał i mechanika codziennego przypomnienia
type: grilling
status: closed
assignee: mateusz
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

## Odpowiedź

Rozstrzygnięte grillingiem 2026-07-14.

**Zakres: konfigurowalny harmonogram przypomnień o treningach — nic więcej.** Powiadomienia od
celów rocznych („jesteś 40 km za planem") jawnie odrzucone — dashboard je pokrywa. Potrzeba
sformułowana wprost: przypomnienia typu cron, wiele razy dziennie, per rutyna (np. codziennie
8:00 hangboard, 9:00 rozciąganie, 20:00 hangboard; wtorek 16:00 core, czwartek 16:00 push),
**konfigurowalne z aplikacji**, nie z crontaba.

**Harmonogram przypomnień nie podważa decyzji „bez harmonogramu" z ticketu 003.** To byt wyłącznie
warstwy powiadomień: zignorowane przypomnienie nie ma żadnych skutków domenowych — nie łamie
streaka, nie wpływa na frekwencję 95%, nie zapisuje „pominiętego treningu". Streak i cele dalej
liczą się tylko z faktycznie wykonanych sesji. Przypomnienie to budzik, nie kontrakt.

**Encja (nazwa EN):**

```
ReminderRule
  routineRef    którą rutynę przypomina (tap → deep link do odtwarzacza, ticket 012)
  daysOfWeek    maska dni tygodnia (codziennie = wszystkie)
  hour          pełna godzina lokalna (Europe/Warsaw) — ziarnistość godzinowa, bez minut
  enabled
```

**Kanał: wyłącznie Web Push.** Telefon to Pixel 8 Pro (Android) — PWA zainstalowana na ekranie
głównym dostaje push przez FCM jako normalne powiadomienie systemowe, przy zamkniętej aplikacji.
Zero zewnętrznych kont (para kluczy VAPID, biblioteka `web-push`). Telegram odrzucony wprost;
e-mail nie jest budowany — zapisany tylko jako znany plan B, gdyby push w praktyce zawodził.
Mitygacja martwej subskrypcji: aplikacja przy otwarciu sprawdza, czy subskrypcja żyje, i głośno
krzyczy, jeśli nie.

**Treść: minimalna, z nazwą rutyny.** Tytuł = nazwa rutyny, body = pochodna z pozycji
(np. „6 ćwiczeń · ~18 min"), tap = deep link do odtwarzacza. Żadnego stanu streaka ani celów
w treści.

**Mechanika: głupi cron.** Bez tłumienia „już zrobiłem" (job NIE zagląda w sesje), bez ponawiania
i eskalacji. Jedna reguła = jedno powiadomienie o swojej godzinie. Job powiadamiający czyta
wyłącznie `ReminderRule` i `Routine`.

**Odpalanie: scheduler wewnątrz aplikacji, tick co godzinę.** Backend i tak musi istnieć
(subskrypcje push, wysyłka VAPID); pętla raz na godzinę wysyła reguły pasujące do bieżącej godziny,
czytając je prosto z bazy — edycja w UI działa od następnego ticka, bez synchronizacji z crontabem.
Cron systemowy odrzucony (reguły są w bazie — generowanie crontaba to dwa miejsca prawdy), osobny
worker odrzucony (narzut deploymentu na skalę kilku powiadomień dziennie). **Konsekwencja dla
stacku ([008](008-wybor-stacku.md)): backend musi być długo żyjącym procesem** — architektury
czysto serverless/static odpadają.
