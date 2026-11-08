# Research: Web Push w PWA na Androidzie (#101)

Ticket research (mapa #100). Tylko fakty, bez decyzji. Stan na listopad 2026: Angular
`22.0.6` (`@angular/service-worker`), `web-push` `^3.6.7`, Chrome na Pixelu, PWA
zainstalowane (WebAPK).

## Punkt wyjścia: obecna implementacja

- Scheduler wysyła push przez `web-push` z `TTL: 3600` i `urgency: 'high'`
  (`apps/scheduler/src/app/reminders/push-sender.service.ts`).
- Payload jest w formacie `ngsw` (bez własnego service workera): `title`, `body`, `icon`,
  `tag: reminder-<routineId>`, `data.onActionClick.default` = `navigateLastFocusedOrOpen`
  (`reminder-notification.ts`). Bez `actions`.
- Sesja to JWT w ciasteczku `httpOnly`, `sameSite: 'lax'`
  (`apps/api/src/app/auth/auth.controller.ts`); aplikacja i API są na tym samym originie.

## 1. Przyciski akcji

**Ile:** maksymalnie **2** przyciski autora. Blink: `kNotificationMaxActions = 2`
([notification_constants.h][blink-const]); Android: `MAX_AUTHOR_PROVIDED_ACTION_BUTTONS = 2`
([NotificationBuilderBase.java][nbb]). Nadmiarowe akcje są ignorowane
(`Notification.maxActions`, [MDN][mdn-maxactions]). Gdy powiadomienie ma `image`, przyciski nie
mają ikon (dzielą wiersz z przyciskiem ustawień strony,
[NotificationPlatformBridge.java][npb]). Na Androidzie 7+ ikony akcji w ogóle nie są pokazywane
([web.dev][webdev-display]).

**Obsługa w `ngsw`** (zweryfikowane w `node_modules/@angular/service-worker/ngsw-worker.js`,
[docs Angulara][ng-push]):

- `ngsw` sam przekazuje do `showNotification` pola: `actions`, `badge`, `body`, `data`, `dir`,
  `icon`, `image`, `lang`, `renotify`, `requireInteraction`, `silent`, `tag`, `timestamp`,
  `title`, `vibrate`.
- `data.onActionClick` to mapa: klucz `default` (tap w treść) lub `action` id przycisku →
  `{ operation, url }`. Działa **per przycisk**.
- Operacje: `openWindow`, `focusLastFocusedOrOpen`, `navigateLastFocusedOrOpen`,
  `sendRequest`. Brak wpisu / nieznana operacja → nic się nie dzieje poza zamknięciem
  powiadomienia i zdarzeniem `SwPush.notificationClicks` w otwartych kartach.
- Powiadomienie jest zawsze zamykane (`notification.close()`) przed wykonaniem operacji.

**Akcja bez otwierania aplikacji** (`sendRequest`): kod `ngsw` to dosłownie
`await this.scope.fetch(urlToOpen)`:

- wyłącznie **GET**, bez body i bez własnych nagłówków (nie da się dodać `Authorization`);
- `fetch()` domyślnie ma `credentials: 'same-origin'` ([MDN][mdn-credentials]) — żądanie z SW
  na ten sam origin **wysyła ciasteczko sesji** (`httpOnly` nie przeszkadza, SW nie musi go
  czytać). JWT trzymany w JS (np. `localStorage`) nie byłby dostępny w SW;
- brak informacji zwrotnej dla użytkownika: powiadomienie już zniknęło, błąd `fetch` (offline,
  401) nie jest nigdzie pokazywany;
- mutacja pod GET: ciasteczko `SameSite=Lax` jest wysyłane także przy nawigacjach top-level
  GET z innych stron ([MDN SameSite][mdn-samesite]) — to właściwość GET, nie `ngsw`.

**Własny service worker:** potrzebny, gdy akcja ma robić coś więcej niż GET (POST/PATCH,
odpowiedź w postaci nowego powiadomienia „Zrobione ✓”, ponowienie, zamknięcie innych
powiadomień, akcja `type: 'text'`). Typowy wzorzec: własny plik SW z
`importScripts('./ngsw-worker.js')` i dodatkowym listenerem `notificationclick`; listener `ngsw`
działa obok i dla akcji bez wpisu w `onActionClick` nic nie robi.

## 2. Limity treści

- Chrome na Androidzie buduje powiadomienie jako `BigTextStyle` (bez obrazka) albo
  `BigPictureStyle` (z `image`) ([StandardNotificationBuilder.java][snb]). `InboxStyle` nie
  jest używany.
- **Zwinięte:** tytuł + **jedna linia** treści (`setContentText`), dalej ucięte; pod spodem
  origin jako `subText` ([Android: expanded][android-expanded]).
- **Rozwinięte (`BigTextStyle`):** cała treść w wielu liniach; znaki nowej linii w `body` dają
  osobne wiersze. Android nie publikuje sztywnego limitu linii; Chrome przycina tekst do 5120
  znaków, z komentarzem, że ekran pokazuje „ok. 500 znaków” ([NotificationBuilderBase.java][nbb]).
- **Lista 3–8 zadań:** jako `body` z `\n` mieści się w widoku rozwiniętym (8 krótkich linii
  ≈ 200–300 znaków). W widoku zwiniętym widać tylko pierwszą linię. Nie ma natywnej listy
  (InboxStyle ma limit 6 linii, ale Chrome go nie używa).
- **Z `image`:** w trybie rozwiniętym obrazek zastępuje długi tekst (body jako jednolinijkowe
  podsumowanie) — obrazek i lista się wykluczają. Obrazek: 4:3 / szerokość 450 dp, max
  1800×900 px; ikona max 320 px; **badge** (ikona paska stanu, monochromatyczna) 24 dp,
  max 96 px ([notification_constants.h][blink-const], [web.dev][webdev-display]).
- Payload push: gwarantowane co najmniej **4096 B** (413 przy przekroczeniu,
  [web.dev protokół][webdev-protocol]).
- Na Androidzie powiadomienie wisi, aż użytkownik je obsłuży — `requireInteraction` nic nie
  zmienia ([web.dev zachowanie][webdev-behaviour]).

## 3. Zastępowanie i grupowanie

- **`tag`:** nowe powiadomienie z tym samym tagiem zastępuje poprzednie (na tym samym originie)
  **po cichu** ([web.dev][webdev-behaviour]); Chrome mapuje to na
  `setOnlyAlertOnce(!renotify)` ([StandardNotificationBuilder.java][snb]).
- **`renotify: true`:** podmiana znowu dzwoni/wibruje; wymaga `tag` (bez niego TypeError).
  `silent: true` wygrywa z `renotify`.
- **Podmiana wysłanego powiadomienia:** tak — drugi push z tym samym `tag` (format `ngsw`
  wystarczy). **Usunięcie** powiadomienia z serwera wymaga własnego SW
  (`registration.getNotifications({ tag })` → `close()`), a i tak push musi coś pokazać:
  jeśli handler `push` nie wyświetli powiadomienia, Chrome pokaże „Ta strona została
  zaktualizowana w tle” ([web.dev handling][webdev-handling]).
- **`Topic`** (nagłówek Web Push, `web-push` opcja `topic`, ≤32 znaki): podmienia wiadomość
  jeszcze **niedostarczoną** (czekającą w push service), np. gdy telefon był offline
  ([web.dev protokół][webdev-protocol]). To nie dotyczy już wyświetlonych powiadomień.
- **Grupowanie:** Chrome ustawia `setGroup(origin)`, ale nie publikuje powiadomienia
  podsumowującego (TODO crbug 40498483), więc nie ma prawdziwego stosu ([nbb][nbb]). Android
  7+ sam grupuje ≥4 powiadomienia aplikacji ([Android: group][android-group]). Dla
  zainstalowanego PWA (WebAPK) powiadomienie publikuje aplikacja WebAPK — własna ikona, nazwa i
  kanały powiadomień w ustawieniach Androida ([npb][npb]).

## 4. Dostarczanie

- Push service dla Chrome to **FCM**.
- **TTL:** wymagany; po jego upływie wiadomość jest usuwana bez dostarczenia. `TTL: 0` =
  „teraz albo wcale”. FCM: maks. 2 419 200 s (28 dni), offline → trzyma do powrotu sieci
  w granicy TTL, potem dostarcza wszystkie zaległe ([FCM lifespan][fcm-lifespan]). Domyślny
  TTL w `web-push` to 4 tygodnie ([web-push][web-push]); u nas 1 h.
- **`Urgency`:** `very-low` | `low` | `normal` (domyślnie) | `high` ([RFC 8030 §5.3][rfc8030]).
  FCM: wiadomości normal mogą czekać w trybie Doze do wyjścia z niego (okno konserwacyjne);
  high FCM próbuje dostarczyć od razu, także w Doze ([FCM priority][fcm-priority]). Oficjalna
  dokumentacja nie opisuje wprost mapowania `Urgency` → priorytet FCM dla Web Push; w praktyce
  (zgłoszenia deweloperów) `normal` daje opóźnienia rzędu minut–godziny przy uśpionym
  telefonie, `high` je usuwa.
- **Degradacja priorytetu:** FCM może obniżyć high → normal, jeśli wiadomości high nie
  kończą się widocznym powiadomieniem (ocena ok. 7 dni na instancję) lub gdy użytkownik
  wyłączył powiadomienia ([FCM priority][fcm-priority]).
- **Typowe opóźnienia:** brak gwarancji/SLA czasu dostarczenia. Telefon aktywny lub `high`:
  zwykle sekundy. Normal + Doze: do najbliższego okna konserwacyjnego. Battery Saver / aplikacja
  w kategorii „Ograniczone” (restricted) mogą dodatkowo opóźniać.
- **Offline:** wiadomość czeka w FCM do końca TTL; po wygaśnięciu ginie bez śladu (nadawca
  dostał wcześniej 201). Brak potwierdzenia doręczenia do urządzenia.
- Subskrypcja martwa → push service odpowiada 404/410 (już obsługiwane).

## 5. Planowanie po stronie klienta

- **Notification Triggers** (`showTrigger: new TimestampTrigger(...)`): rozwój **zakończony**
  — origin trial ukończony, launch nie nastąpił ([Chrome docs][triggers]). W Chromium zostały
  stałe (`kMaxNotificationShowTriggerDelay`), ale API nie jest dostępne bez flag.
- **Periodic Background Sync:** tylko zainstalowane PWA, częstotliwość decyduje przeglądarka
  (site engagement, zasilanie, sieć), brak jakiejkolwiek precyzji czasu
  ([Chrome docs][periodic-sync]) — nie nadaje się do budzika o konkretnej godzinie.
- Strona WWW nie ma dostępu do Androidowych alarmów (`AlarmManager`). Jedyną drogą do
  powiadomienia o konkretnej porze, gdy aplikacja jest zamknięta, pozostaje **push z serwera**
  (scheduler).

## Wnioski dla mapy

Fakty, od których zależą decyzje #104 / #105:

1. Maks. **2 przyciski** akcji w powiadomieniu na Androidzie/Chrome.
2. `ngsw` obsługuje akcje per przycisk bez własnego SW, ale „w tle” umie tylko **GET**
   (`sendRequest`) bez nagłówków, bez informacji zwrotnej; ciasteczko sesji (same-origin,
   `SameSite=Lax`) jest wysyłane. POST/feedback/zamykanie powiadomień = **własny SW**
   (`importScripts('./ngsw-worker.js')`).
3. Widok zwinięty: tytuł + **1 linia**. Rozwinięty: wieloliniowe `body` (`\n`) — lista 3–8
   krótkich zadań się mieści, ale tylko po rozwinięciu. `image` i lista się wykluczają.
4. Payload ≥4 KB gwarantowane — limitem jest czytelność, nie bajty.
5. `tag` podmienia wyświetlone powiadomienie po cichu (`renotify` żeby zadzwoniło); `Topic`
   podmienia tylko niedostarczone. Prawdziwego grupowania (summary) Chrome nie robi.
6. Każdy push **musi** wyświetlić powiadomienie (inaczej Chrome pokaże swoje), więc „ciche”
   aktualizacje/kasowanie z serwera nie są bezpieczne.
7. Precyzja: bez gwarancji; `urgency: high` + krótki TTL to najlepsze, co dostępne (obecnie
   używane). High bez widocznego powiadomienia grozi degradacją.
8. Planowanie po stronie klienta nie istnieje w praktyce (Triggers zakończone, Periodic Sync
   nieprecyzyjny) → zostaje **scheduler serwerowy**.

[blink-const]: https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/public/common/notifications/notification_constants.h
[nbb]: https://chromium.googlesource.com/chromium/src/+/main/chrome/browser/notifications/android/java/src/org/chromium/chrome/browser/notifications/NotificationBuilderBase.java
[snb]: https://chromium.googlesource.com/chromium/src/+/main/chrome/browser/notifications/android/java/src/org/chromium/chrome/browser/notifications/StandardNotificationBuilder.java
[npb]: https://chromium.googlesource.com/chromium/src/+/main/chrome/android/java/src/org/chromium/chrome/browser/notifications/NotificationPlatformBridge.java
[mdn-maxactions]: https://developer.mozilla.org/en-US/docs/Web/API/Notification/maxActions_static
[mdn-credentials]: https://developer.mozilla.org/en-US/docs/Web/API/Request/credentials
[mdn-samesite]: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#samesitesamesite-value
[ng-push]: https://angular.dev/ecosystem/service-workers/push-notifications
[webdev-display]: https://web.dev/articles/push-notifications-display-a-notification
[webdev-behaviour]: https://web.dev/articles/push-notifications-notification-behaviour
[webdev-handling]: https://web.dev/articles/push-notifications-handling-messages
[webdev-protocol]: https://web.dev/articles/push-notifications-web-push-protocol
[android-expanded]: https://developer.android.com/develop/ui/views/notifications/expanded
[android-group]: https://developer.android.com/develop/ui/views/notifications/group
[fcm-priority]: https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-priority
[fcm-lifespan]: https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan
[rfc8030]: https://www.rfc-editor.org/rfc/rfc8030#section-5.3
[web-push]: https://github.com/web-push-libs/web-push
[triggers]: https://developer.chrome.com/docs/web-platform/notification-triggers
[periodic-sync]: https://developer.chrome.com/docs/capabilities/periodic-background-sync
