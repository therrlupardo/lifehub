# Powiadomienia Web Push (#20)

Decyzje: [ticket 006](../wayfinder/tickets/006-powiadomienia.md). Przypomnienie to budzik, nie
kontrakt — nie wpływa na streak ani cele.

## Docelowy model — uogólnione powiadomienia (Etap 3)

Rozstrzygnięty na mapie [#100](https://github.com/therrlupardo/lifehub/issues/100) (#104, #105,
#107), budowany w Etapie 3 [roadmapy](roadmap.md). Zbudowane już (#118): `NotificationRule`,
Rytm, scheduler co kwadrans, rejestr dostawców z dostawcą `routine` i CRUD
`/api/notifications/rules` — szczegóły w „Jak to działa (dziś)"; wspólny formularz z edytorem
Rytmu (#119); ekran „Powiadomienia" i Własne Przypomnienia (`kind=custom`, #120); Poranny
przegląd i Wieczorne planowanie (`morning-review`, `evening-planning`, #126).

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

- **`NotificationRule`** (`kind` × Rytm × godzina `HH:MM` co 15 min, czas polski, `routineId`
  dla `kind=routine`; `title`, `body`, `target` dla `kind=custom`) i **`PushSubscription`** (jedno urządzenie) w bazie. Rytm to JSON
  `{ type: 'daily' }`, `{ type: 'weekdays', weekdays: [0–6] }` (0 = poniedziałek) albo
  `{ type: 'monthDays', days: [1–31 | 'last'] }`; typ i walidacja w `@lifehub/domain`
  (`Rhythm`, `isValidRhythm`, `rhythmIncludesDay`). Usunięcie (lub archiwizacja) rutyny usuwa jej
  reguły. Migracja `20261116120000_notification_rules` przeniosła każdą dawną `ReminderRule`
  jako `kind=routine` (maska dni → Rytm dni tygodnia, `hour` → `hour:00`) i usunęła starą tabelę.
- **Własne Przypomnienie** (`kind=custom`, #120, migracja `20261116180000_custom_notification_rules`):
  Treść (`title`, wymagana, ≤ 80 znaków), Dopisek (`body`, opcjonalny, ≤ 200, pusty = `null`) i
  „Dotknięcie otwiera" (`target`) — **klucz** ekranu z zamkniętej listy `NOTIFICATION_TARGETS`
  (`dashboard` → `/`, `day-plan` → `/day-plan`, `training` → `/training/routines`, `goals` →
  `/goals`; `notificationTargetPath` w `@lifehub/domain`), nigdy dowolny URL. CHECK w bazie: reguła
  `custom` ma niepusty tytuł i znany cel, nie ma `routineId`; inne rodzaje nie mają kolumn `custom`.
- **Poranny przegląd i Wieczorne planowanie** (`kind=morning-review` / `evening-planning`, #126,
  migracja `20261116200000_notification_defaults`): reguły tylko z porą (Rytm, godzina,
  `enabled`) — treść powstaje z Planu dnia w chwili wysyłki; istniejące CHECK-i trzymają
  `routineId` i kolumny `custom` puste, nowy `NotificationRule_kind_check` dopuszcza tylko znane
  rodzaje. **Domyślne reguły** (7:00 Poranny przegląd, 21:00 Wieczorne planowanie, codziennie;
  `NOTIFICATION_DEFAULT_RULES` w `@lifehub/domain`) daje `POST
  /api/notifications/defaults/day-plan`, który ekran Planu dnia woła przy każdym wejściu. Znacznik
  „już dane" to wiersz `NotificationDefaults (userId, module)` (klucz główny, CHECK `module IN
  ('day-plan')`), wstawiany `ON CONFLICT DO NOTHING` w tej samej transakcji co reguły: tylko
  pierwsze wywołanie (także przy wyścigu — drugie czeka na klucz pierwszego) tworzy reguły, a
  usunięte przez użytkownika nie wracają. Kolejny moduł z domyślnymi regułami = nowa wartość
  `NOTIFICATION_DEFAULTS_MODULES` + rozszerzony CHECK.
- **API**: `GET /api/notifications/rules[?kind=routine|custom|morning-review|evening-planning]`,
  `POST /api/notifications/rules` (`{ kind: 'routine', routineId, rhythm, time, enabled }`,
  `{ kind: 'custom', title, body, target, rhythm, time, enabled }` albo
  `{ kind: 'morning-review' | 'evening-planning', rhythm, time, enabled }`),
  `PATCH`/`DELETE /api/notifications/rules/:id` (rodzaju nie da się zmienić; PATCH przyjmuje tylko
  pola zapisanego rodzaju — `routineId` reguły `custom` albo `title` reguły Planu dnia to 400),
  `POST /api/notifications/defaults/:module` (204; nieznany moduł — 400). Tekst jest przycinany.
- **Ekrany w aplikacji.** **Powiadomienia** (`/notifications`, zębatka w nagłówku Kokpitu): karta
  „To urządzenie" ze stanem (włączone / wyłączone / przestały działać / zablokowane /
  nieobsługiwane / chwilowo niedostępne) i akcją naprawy, lista Własnych Przypomnień z „Dodaj"
  (`/notifications/new`, `/notifications/:id/edit`) i skróty do przypomnień w modułach (Trening,
  Plan dnia — z liczbą reguł).
  **Trening → Przypomnienia** (`/training/reminders`) — reguły `kind=routine`; dodawanie i edycja
  na osobnym ekranie (`/training/reminders/new`, `/training/reminders/:id/edit`); stan urządzenia
  jest tu tylko jednolinijkowym podsumowaniem prowadzącym do Powiadomień (karta z akcjami
  przeniesiona tam w #120). **Plan dnia → Ustawienia → Przypomnienia** (`lh-day-plan-reminders`
  na ekranie `/day-plan`, #126) — reguły Porannego przeglądu i Wieczornego planowania z „Dodaj"
  (`/day-plan/reminders/new[?kind=…]` z wyborem rodzaju, `/day-plan/reminders/:id/edit`);
  wejście na ekran daje domyślne reguły. Wszystkie listy to wspólny komponent
  `lh-reminder-list` (wstrzymaj / edytuj / usuń), karta urządzenia to `lh-push-device-card`
  (`compact` = podsumowanie).
- **Formularz w aplikacji** (#119): jeden dla wszystkich rodzajów — `lh-reminder-form`
  (`apps/web/src/app/notifications/reminder-form/`, wejście `kind`): godzina + minuty
  00/15/30/45, Rytm, pola rodzaju (rutyna: wybór rutyny; własne: Treść, Dopisek, „Dotknięcie
  otwiera": Kokpit / Plan dnia / Trening / Cele; Plan dnia: brak — nowa reguła startuje o 7:00 /
  21:00), podgląd pusha (dla rodzajów Planu dnia przykładowa treść z tych samych funkcji co
  scheduler i dopisek, kiedy push nie przychodzi), przyklejona stopka z
  „Usuń" przy edycji. Edytor Rytmu `lh-rhythm-editor` i opis Rytmu po polsku (`formatRhythm`,
  pipe `rhythmLabel`) leżą w `apps/web/src/app/shared/` — użyją ich też Zadania cykliczne.
- **Scheduler** (`apps/scheduler`) co kwadrans UTC (= kwadrans polski) bierze włączone reguły,
  których godzina i Rytm pasują do bieżącego slotu w Europe/Warsaw (`notificationSlotAt`,
  `isNotificationRuleDue` w `@lifehub/domain`), i pyta **dostawcę treści** rodzaju reguły
  (`apps/scheduler/.../notifications/content/`, plik na rodzaj, rejestr
  `NotificationContentRegistry`) o `{ title, body, url }`; `null` = brak pusha. Dostawca podaje
  też TTL i `tag` (rutyna: 6 h, `routine:<routineId>`; własne: 6 h, `custom:<ruleId>`; Poranny
  przegląd: do 12:00, `morning-review`; Wieczorne planowanie: do północy, `evening-planning` —
  nowe zastępuje stare). Zmiana czasu:
  przy przejściu na letni sloty 02:00–02:45 są wysyłane razem z 03:00, przy powrocie na zimowy
  powtórzona godzina 02:00–02:45 nic nie wysyła — każda reguła odpala raz. Bez tłumienia „już
  zrobiłem", bez ponowień; subskrypcje z odpowiedzią 404/410 są usuwane.
- **Treść rutyny**: tytuł = nazwa rutyny, treść = podsumowanie („6 ćwiczeń, 10 serii, ~18
  minut"). Payload w formacie service workera Angulara (`notification.data.onActionClick`) — tap
  otwiera `/training/routines/:id`, ekran startu rutyny (jedno dotknięcie „Rozpocznij" uruchamia
  odtwarzacz; gest jest potrzebny do odblokowania dźwięku).
- **Treść własnego**: tytuł = Treść, treść = Dopisek (pusty, gdy brak), tap otwiera ścieżkę celu.
  Bez tłumienia.
- **Treść Porannego przeglądu** (`morning-review-content.provider.ts`): tytuł „Dziś: N zadań"
  (polska odmiana: 1 zadanie / 2–4 zadania / 5 zadań), treść = tytuły Zadań do zrobienia
  dzisiaj, po jednym w linii, maks. 7, potem „+N więcej"; tap → `/day-plan`. `null` (brak
  pusha), gdy nie ma nic do zrobienia: brak planu, pusty plan albo wszystko zrobione / pominięte.
  „Do zrobienia" liczy się jak w widoku dnia (szczegóły: [day-plan.md](day-plan.md) →
  Przypomnienia). TTL = od godziny reguły do 12:00, ale **co najmniej 1 h** — reguła o 11:30 albo
  po południu żyje godzinę, żeby dotarła do telefonu chwilowo bez sieci.
- **Treść Wieczornego planowania** (`evening-planning-content.provider.ts`): `null`, gdy plan na
  jutro jest Ułożony; inaczej tytuł „Ułóż plan na jutro", treść „N zadań do nadrobienia", gdy
  planowanie jutra ma podpowiedzi Nadrobienia (pusta, gdy nie ma); tap → `/day-plan/evening`
  (kreator). TTL = do północy, co najmniej 15 min (jeden slot — reguła o 23:45).
  Teksty obu buduje `morningReviewText` / `eveningPlanningText` w `@lifehub/domain`.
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
  powiadomienia w Kokpit → Powiadomienia (zębatka).
- Subskrypcja jest przypisana do adresu (origin) aplikacji. Nowy adres Quick Tunnela =
  ponowna instalacja PWA i ponowne włączenie powiadomień.
