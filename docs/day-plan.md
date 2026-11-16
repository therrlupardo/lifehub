# Plan dnia — model i API

Model Planu dnia (#121, decyzje z mapy #100: #102 model, #103 Odwołanie). Pojęcia (Plan dnia,
Ułożony plan, Zadanie, Zadanie cykliczne, Pominięte, Nadrobienie, Rytm) definiuje `CONTEXT.md`;
tu jest tylko to, jak są zapisane i liczone.

## Tabele

| Tabela          | Co trzyma                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `DayPlan`       | Plan jednego dnia użytkownika: `date` (`@db.Date`, dzień kalendarzowy czasu polskiego), unikalne `(userId, date)`; `plannedAt` ≠ null = Ułożony. |
| `DayPlanTask`   | Zadanie: tytuł, notatka, `status` (`TODO`/`DONE`/`SKIPPED`), `completedAt` (tylko przy `DONE`), `position` (ręczna kolejność). |
| `RecurringTask` | Zadanie cykliczne (szablon): tytuł, notatka, `rhythm` (JSON `Rhythm` z `@lifehub/domain`), `active`, `deletedAt`. |

Oba `DayPlanTask` i `RecurringTask` mają też parę `refKind`/`refId` — Odwołanie (niżej).

Trzy stany dnia są rozróżnialne: **brak planu** (brak wiersza `DayPlan`), **plan nieułożony**
(wiersz bez `plannedAt`, także pusty) i **Ułożony plan**.

Zadanie jest jednym z trzech rodzajów:

- **jednorazowe** — `recurringTaskId` i `copiedFromId` puste;
- **wystąpienie Zadania cyklicznego** — `recurringTaskId` ustawione; unikalne
  `(recurringTaskId, dayPlanId)`, czyli jedno wystąpienie na szablon i dzień (plan jest
  jednoznaczny dla użytkownika i daty);
- **kopia z Nadrobienia** — jednorazowe z `copiedFromId` (unikalne) wskazującym oryginał.
  Oryginał ma `catchUpOutcome` (`ACCEPTED`/`DISMISSED`); ustawione raz, podpowiedź nie wraca.

Ograniczenia CHECK w migracji: `completedAt` ⇔ `DONE`; tylko jednorazowe mają kopię/wynik
Nadrobienia; `deletedAt` tylko na wystąpieniach; Rytm szablonu to obiekt ze znanym `type`;
Odwołanie ma obie kolumny albo żadną, a `refKind` jest znanym rodzajem.

## Reguły

Czyste funkcje w `libs/domain/src/lib/day-plan/day-plan.ts`, API tylko czyta dane i je woła.

- **Pominięte** — `effectiveTaskStatus`: zapisane `TODO` dnia, który minął, czyta się jako
  `skipped`. Zapis `SKIPPED` następuje tylko przy decyzji użytkownika (albo przy przyjęciu
  Nadrobienia). Bez joba o północy; nic nie przechodzi samo na kolejny dzień.
- **Materializacja wystąpień** — przy odczycie lub zapisie dnia **D ≥ dziś** (czas polski)
  API dopisuje na koniec planu wystąpienia szablonów aktywnych, nieusuniętych, których Rytm
  obejmuje D i które nie mają jeszcze wystąpienia w D (`templatesDueOn`). Zapis to
  `createMany … skipDuplicates` po kluczu `(recurringTaskId, dayPlanId)` — równoległy odczyt
  nic nie zdubluje. Plan powstaje tylko wtedy, gdy jest co na nim położyć.
  - **Dni przeszłe nie są materializowane** — dzień, którego nikt nie otworzył, nie dostaje
    po fakcie wystąpień z dzisiejszej wersji szablonu.
  - **Przyszłość tylko na żądanie** — powstaje wyłącznie dzień, który odczytano (np. jutro w
    Wieczornym planowaniu). Oś dni (`GET days?from&to`) nic nie zapisuje: liczy wystąpienia,
    które dopiero powstaną (`summarizeDay`), żeby liczby zgadzały się z widokiem dnia.
  - Edycja, wstrzymanie (`active = false`) albo usunięcie szablonu dotyczy więc tylko dni bez
    wystąpienia; istniejące zostają. Szablonu nie usuwa się fizycznie (`deletedAt`).
  - Usunięte wystąpienie zostaje jako nagrobek (`deletedAt`), żeby nie wróciło przy kolejnym
    odczycie. Jednorazowe usuwa się na stałe.
- **Nadrobienie** — `catchUpSuggestions`: dla planowanego dnia D źródłem jest **ostatni Ułożony
  plan przed D**; podpowiada jego jednorazowe Zadania bez decyzji Nadrobienia, które są
  Pominięte, a gdy źródłem jest dzisiejszy plan — także jeszcze niezrobione. Plany nieułożone
  nie dają podpowiedzi. Przyjęcie tworzy kopię na końcu planu D i oznacza oryginał jako
  `SKIPPED` + `ACCEPTED`; odrzucenie ustawia `DISMISSED`.

## API (`/api/day-plan`)

Typy kontraktu: `libs/domain/src/lib/day-plan/api.ts`. Dni jako `YYYY-MM-DD`.

| Metoda i ścieżka                                 | Body                                   | Odpowiedź                    |
| ------------------------------------------------ | -------------------------------------- | ---------------------------- |
| `GET days?from=&to=` (≤ 62 dni)                  | —                                      | `DaySummaryView[]`           |
| `GET days/:date`                                 | —                                      | `DayPlanView`                |
| `POST days/:date/approve`                        | —                                      | `DayPlanView` (Ułożony)      |
| `POST days/:date/tasks`                          | `CreateTaskRequest`                    | `TaskView`                   |
| `PUT days/:date/order`                           | `ReorderTasksRequest` (wszystkie id)   | `DayPlanView`                |
| `PATCH tasks/:id`                                | `UpdateTaskRequest`                    | `TaskView`                   |
| `DELETE tasks/:id`                               | —                                      | 204                          |
| `GET days/:date/catch-up`                        | —                                      | `CatchUpSuggestionView[]`    |
| `POST days/:date/catch-up/:taskId/accept`        | —                                      | `TaskView` (kopia)           |
| `POST days/:date/catch-up/:taskId/dismiss`       | —                                      | 204                          |
| `GET recurring-tasks`                            | —                                      | `RecurringTaskView[]`        |
| `POST recurring-tasks`                           | `RecurringTaskRequest`                 | `RecurringTaskView`          |
| `PATCH recurring-tasks/:id`                      | `UpdateRecurringTaskRequest`           | `RecurringTaskView`          |
| `DELETE recurring-tasks/:id`                     | —                                      | 204                          |

## Odwołanie (#125)

Decyzje #103. Odwołanie `ref: { kind, id }` (`TaskRef` w
`libs/domain/src/lib/day-plan/task-ref.ts`) to para nullable kolumn `refKind`/`refId` na
`DayPlanTask` i `RecurringTask`. W MVP jedyny rodzaj to `routine` (rutyna treningowa); kolejne
(Finanse) dochodzą jako nowa wartość `TASK_REF_KINDS`, nowy resolver i rozszerzony CHECK.

- **Bez FK** — odwołanie jest polimorficzne. Usunięta albo zarchiwizowana rutyna nic nie
  kasuje: resolver jej nie zwraca, więc Zadanie czyta się jako zwykłe (`ref: null`, status jak
  zapisany, tytuł Zadania zostaje). Kolumny zostają w wierszu, nieużywane.
- **Kopiowanie** — wystąpienie dostaje Odwołanie szablonu przy materializacji, kopia z
  Nadrobienia — Odwołanie oryginału. Edycja Odwołania szablonu działa, jak każda edycja
  szablonu, tylko na dni bez wystąpienia.
- **Rutyny nie trafiają do planu same** — Zadanie z Odwołaniem tworzy użytkownik.

### Rozwiązywacze

Plan dnia ma rejestr rozwiązywaczy per `kind` (`TaskRefResolverRegistry`,
`apps/api/src/app/day-plan/task-ref-resolver*.ts`, token `TASK_REF_RESOLVERS`). Rozwiązywacz
mieszka w module źródłowym i nie zna Planu dnia — dla `routine`:
`apps/api/src/app/training/sources/routine-task-ref.resolver.ts`, eksportowany z
`TrainingModule` i wpinany w `DayPlanModule` (jak źródła celów w `GoalsModule`). Dla
użytkownika, listy id i zakresu dni zwraca obiekty widoczne dla użytkownika: tytuł, cel
kliknięcia i dni (czas polski), w których obiekt był zrobiony.

- **Rutyna zrobiona w dniu D** = pełna sesja (`isPlannedSessionComplete`, ta sama kompletność
  co seria treningowa) tej rutyny, tego użytkownika, rozpoczęta w D czasu polskiego. Cel
  kliknięcia: `/training/routines/:id` (ekran startu). Tytuł: nazwa rutyny.
- **Liczone przy odczycie, batchem** — każdy odczyt (dzień, oś dni, Nadrobienie, lista
  szablonów, odpowiedź zapisu) zbiera wszystkie Odwołania i woła każdy rozwiązywacz raz: dla
  rutyn jedno zapytanie o rutyny i jedno o sesje z całego zakresu. Bez N+1, bez zapisu.

### Status

`effectiveTaskStatus(stored, day, today, refDone)`: gdy Odwołanie było zrobione w dniu Zadania,
Zadanie czyta się `done` — niezależnie od zapisanego statusu i od tego, że dzień minął.
Inaczej obowiązują dotychczasowe reguły (zapisany status, Pominięte dla minionego `todo`).

- **Ręczne odhaczenie** działa jak dotąd — zapisuje `DONE` (np. rutyna zrobiona poza aplikacją).
- **Ręczne odznaczenie / pominięcie** zapisuje `TODO`/`SKIPPED`, ale dopóki rutyna jest
  zrobiona tego dnia, Zadanie dalej czyta się `done` — fakt wygrywa. API tego nie odrzuca;
  UI rozpoznaje taki stan po `ref.done` i może zablokować checkbox.
- Oś dni liczy `doneCount` tak samo, także dla wystąpień, które dopiero powstaną
  (`summarizeDay` z `doneRefKeys`); Nadrobienie nie podpowiada Zadania zrobionego przez
  Odwołanie.

### Kontrakt

- `TaskView.ref: { kind, id, title, url, done } | null` (`TaskRefView`; `done` = obiekt
  zrobiony w dniu Zadania), `RecurringTaskView.ref: { kind, id, title, url } | null`.
- `CreateTaskRequest`, `UpdateTaskRequest`, `RecurringTaskRequest`,
  `UpdateRecurringTaskRequest` przyjmują `ref?: { kind, id } | null`; `null` usuwa
  Odwołanie, brak pola go nie zmienia. Obiekt musi być widoczny dla użytkownika (dla rutyny:
  wspólny szablon albo własna, niezarchiwizowana) — inaczej 404; zły kształt — 400.

## Przypomnienia (#126)

Poranny przegląd i Wieczorne planowanie to reguły `NotificationRule` (`kind=morning-review` /
`evening-planning`) — model, domyślne reguły i API w [notifications.md](notifications.md). Treść
liczy scheduler (`apps/scheduler`), który czyta tabele Planu dnia bezpośrednio przez Prismę
(`DayPlanReader` w `apps/scheduler/src/app/notifications/content/`) — bez API między usługami i
**bez zapisu**: wystąpienia, które dopiero powstaną, są liczone, nie materializowane.

- **Do zrobienia dziś** — `tasksToDo` (`day-plan.ts`): zapisane Zadania dnia, które czytają się
  `todo` (`effectiveTaskStatus`, z Odwołaniem), w kolejności planu, a po nich wystąpienia
  szablonów, które odczyt dnia by dopisał (`templatesDueOn`, w kolejności szablonów), bez tych,
  których Odwołanie zostało już zrobione. Ta sama reguła co `summarizeDay` osi dni (wspólne
  funkcje pomocnicze), więc push zgadza się z tym, co pokaże ekran.
- **Ułożony jutro** — `DayPlan.plannedAt` jutrzejszego planu; ustawiony → brak pusha.
- **Nadrobienie** — liczba z `catchUpSuggestions` dla jutra (ostatni Ułożony plan przed jutrem,
  dziś = dzień reguły), tak jak `GET days/:date/catch-up`.
- **Odwołanie w schedulerze** — `routine` zrobiona w dniu D, gdy jest pełna sesja tej rutyny
  rozpoczęta w D: czysta część rozwiązywacza rutyny przeszła do `@lifehub/domain`
  (`routineCompletionDays`, `libs/domain/src/lib/training/routine-completion.ts`), używają jej
  `RoutineTaskRefResolver` w API i `DayPlanReader`. Zapytanie (sesje użytkownika z dnia dla rutyn
  z Odwołań, rutyna niezarchiwizowana) scheduler robi sam. Odczyt kolumn Odwołania to
  `storedTaskRef` (`task-ref.ts`), a mapowanie kolumn Planu dnia (dzień `@db.Date`, statusy,
  kolejność Zadań) — `libs/database/src/lib/day-plan-columns.ts`, wspólne dla API i schedulera.
