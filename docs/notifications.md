# Powiadomienia Web Push (#20)

Decyzje: [ticket 006](../wayfinder/tickets/006-powiadomienia.md). Przypomnienie to budzik, nie
kontrakt — nie wpływa na streak ani cele.

## Docelowy model — uogólnione powiadomienia (Etap 3)

Rozstrzygnięty na mapie [#100](https://github.com/therrlupardo/lifehub/issues/100) (#104, #105,
#107), do zbudowania w Etapie 3 [roadmapy](roadmap.md). Do tego czasu obowiązuje stan opisany w
„Jak to działa (dziś)".

- **`NotificationRule { userId, kind, rhythm, time, enabled }`** zastępuje `ReminderRule`.
  Godzina z minutami co 15 min, scheduler tyka co kwadrans. **Rytm** wspólny z Zadaniami
  cyklicznymi: codziennie / wybrane dni tygodnia / wybrane dni miesiąca (także „ostatni"; dzień,
  którego miesiąc nie ma, wypada w jego ostatni dzień).
- **Rodzaje (`kind`) i dostawcy treści.** `routine`, `morning-review`, `evening-planning`,
  `custom`, później np. `finance-monthly`, `weigh-in`. Dostawca w `apps/scheduler` (plik na
  rodzaj) dostaje regułę i datę, zwraca `{ title, body, url }` albo `null` — `null` tłumi push
  (np. Poranny przegląd przy pustym planie, Wieczorne planowanie przy Ułożonym planie na jutro).
  Nowy moduł = nowy `kind` + dostawca.
- **Granice.** Rytm i „czy reguła odpala w slocie" → `libs/domain/notifications`; CRUD →
  `apps/api` (`/api/notifications/*`); dostawcy → `apps/scheduler`, bez API między usługami.
- **Bez akcji w powiadomieniu** — tylko tap → `url`. **TTL per rodzaj:** Poranny przegląd do
  12:00, Wieczorne planowanie do północy, pozostałe 6 h. **`tag` = rodzaj** (rutyna:
  `routine:<id>`), nowe zastępuje stare.
- **Gdzie się edytuje (wariant C z #107).** Reguły żyją w modułach: Poranny przegląd i Wieczorne
  planowanie na ekranie Planu dnia (domyślnie 7:00 i 21:00 codziennie, tworzone przy pierwszym
  wejściu; można je usuwać i dodawać kolejne pory), rutyny w `/training/reminders`. Centralny
  ekran **„Powiadomienia"** (zębatka w Kokpicie): stan urządzenia + Własne Przypomnienia. Jeden
  wspólny formularz dla wszystkich rodzajów.
- **Migracja.** Migracja Prisma kopiuje każdą `ReminderRule` jako `kind=routine` (maska dni →
  Rytm, `hour` → `hour:00`) i usuwa starą tabelę. Zmiana czasu bez zmian względem dziś.

## Jak to działa (dziś)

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
