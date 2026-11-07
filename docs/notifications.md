# Powiadomienia Web Push (#20)

Decyzje: [ticket 006](../wayfinder/tickets/006-powiadomienia.md). Przypomnienie to budzik, nie
kontrakt — nie wpływa na streak ani cele.

## Jak to działa

- **`ReminderRule`** (rutyna × maska dni tygodnia × pełna godzina, czas polski) i
  **`PushSubscription`** (jedno urządzenie) w bazie; CRUD w API pod `/api/notifications/*`,
  ekran w aplikacji: **Trening → Przypomnienia** (`/training/reminders`).
- **Scheduler** (`apps/scheduler`) co pełną godzinę UTC (= pełną godzinę polską) wysyła push
  dla reguł pasujących do bieżącego dnia i godziny w Europe/Warsaw (`reminderSlotAt` w
  `@lifehub/domain`). Zmiana czasu: przy przejściu na letni skok 02:00 jest wysyłany razem z
  03:00, przy powrocie na zimowy powtórzona 02:00 nic nie wysyła — każda reguła odpala raz.
  Bez tłumienia „już zrobiłem", bez ponowień; subskrypcje z odpowiedzią 404/410 są usuwane.
- **Treść**: tytuł = nazwa rutyny, treść = podsumowanie („6 ćwiczeń, 10 serii, ~18 minut").
  Payload w formacie service workera Angulara (`notification.data.onActionClick`) — tap
  otwiera `/training/routines/:id`, ekran startu rutyny (jedno dotknięcie „Rozpocznij" uruchamia
  odtwarzacz; gest jest potrzebny do odblokowania dźwięku).
- Aplikacja przy otwarciu odświeża subskrypcję urządzenia i pokazuje ostrzeżenie, jeśli
  powiadomienia włączone wcześniej na tym urządzeniu przestały działać.

## Klucze VAPID

Wygeneruj parę raz i wpisz do `.env` (nigdy nie commituj klucza prywatnego):

```sh
pnpm exec web-push generate-vapid-keys
```

| Zmienna             | api | scheduler | Opis                                        |
| ------------------- | --- | --------- | ------------------------------------------- |
| `VAPID_PUBLIC_KEY`  | ✓   | ✓         | klucz publiczny (podaje go przeglądarce API) |
| `VAPID_PRIVATE_KEY` |     | ✓         | klucz prywatny — podpisuje wysyłkę          |
| `VAPID_SUBJECT`     |     | ✓         | kontakt dla push service, np. `mailto:…`    |

Bez kluczy obie usługi startują normalnie, logują ostrzeżenie, a wysyłka jest wyłączona.
Zmiana pary kluczy unieważnia istniejące subskrypcje — trzeba ponownie włączyć powiadomienia
na urządzeniu.

## Uwagi

- Push działa tylko w buildzie produkcyjnym (service worker) i przez HTTPS — lokalnie `nx serve`
  pokazuje „nieobsługiwane". Na Pixelu: zainstaluj PWA na ekranie głównym, potem włącz
  powiadomienia w Przypomnieniach.
- Subskrypcja jest przypisana do adresu (origin) aplikacji. Nowy adres Quick Tunnela =
  ponowna instalacja PWA i ponowne włączenie powiadomień.
