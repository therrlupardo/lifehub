---
id: 012
title: Prototyp odtwarzacza treningu — auto-stoper prowadzący przez sesję
type: prototype
status: closed
assignee: mateusz
blocked_by: [003]
---

## Pytanie

Model sesji ([Model rozciągania](003-model-rozciagania-i-streaka.md)) zakłada odhaczanie pozycji
per `RoutineItem`, docelowo zautomatyzowane: po uruchomieniu treningu odpala się stoper, który sam
wylicza, gdzie jest ćwiczenie, gdzie przerwa, i odhacza wykonane pozycje.

Do rozstrzygnięcia prototypem (`/prototype`, wariacje UI):

- Jak wygląda ekran w trakcie ćwiczenia vs w trakcie przerwy? Co jest widoczne z daleka (telefon
  leży na podłodze podczas rozciągania)?
- Jak działa pauza, cofnięcie („jednak nie zrobiłem tej serii") i porzucenie sesji w połowie?
- Ćwiczenia na powtórzenia nie mają czasu — jak player przechodzi dalej (przycisk „zrobione"?
  szacowany czas?)?
- Sygnały dźwiękowe/wibracje na granicach interwałów — co jest potrzebne w PWA?

**Asset:** prototyp (v2 po werdykcie, wcześniej trzy warianty A/B/C) —
[prototypes/012-odtwarzacz-treningu.html](../../prototypes/012-odtwarzacz-treningu.html),
osie pierwszej rundy i werdykt w [prototypes/NOTES-012.md](../../prototypes/NOTES-012.md),
na telefonie: https://claude.ai/code/artifact/e92e8394-3a99-4563-851a-7c277f3172e6.

## Odpowiedź

Rozstrzygnięte prototypem w dwóch rundach (2026-07-15). Wygrał **wielki zegar** (wariant A)
z poprawkami z rundy drugiej — v2 zaakceptowana.

**Kształt odtwarzacza:**

- **Cały ekran koduje fazę kolorem** (zieleń = ćwiczenie, indygo = przerwa, bursztyn = seria
  na powtórzenia) + ogromne cyfry (~30vw) — czytelne z podłogi, z 2 metrów.
- **Ekran przerwy**: „Oddychaj", odliczanie, wiersz „Następne: <ćwiczenie> · seria x/y".
- **Nagłówek**: nazwa rutyny + **licznik czasu do końca całego treningu** (−MM:SS, na żywo;
  pożyczka z wariantu playlisty). Pod nim pasek segmentów (segment = seria) i **progress bar
  bieżącej serii** pod zegarem.
- **Kontrolki: 3 okrągłe przyciski ikonowe bez etykiet** — wstecz / start-pauza / dalej.
  Tap w ekran = pauza (pełnoekranowa zasłona „PAUZA", tap wznawia).
- **Serie na powtórzenia**: jawne zaliczenie — środkowy przycisk zmienia się w ✓ „seria
  zrobiona", tap w ekran też zalicza. **Auto-zaliczanie po szacowanym czasie odrzucone.**
- **„Dalej" zalicza serię** (skrót „skończyłem wcześniej"), nie pomija bez odhaczenia.
- **Cofnięcie**: przycisk wstecz cofa o krok do poprzedniego ćwiczenia (pomija przerwę)
  i zdejmuje odhaczkę — załatwia „jednak nie zrobiłem tej serii".
- **Porzucenie sesji bez afordancji na ekranie** — przycisk „Zakończ" usunięty; przerwany
  trening to po prostu wyjście z odtwarzacza (sesja z częściowymi odhaczkami zostaje
  w historii, dzień niezaliczony — reguła binarna z modelu 003).
- **Ekran startowy minimalny**: nazwa, „N ćwiczeń · M serii · ~X min" (pełne minuty), lista
  pozycji, „Rozpocznij trening". Zero komunikatów technicznych.

**Odrzucone z pozostałych wariantów:** lista-playlista (rozlazła — serie i przerwy jako osobne
wiersze optycznie zawyżają liczbę ćwiczeń), nakładka tap-menu z autopilota (nieintuicyjna,
trudno wrócić do treningu).

**Ustalenia techniczne PWA (wsad do implementacji):**

- **Wake Lock API** obowiązkowy — bez niego ekran gaśnie w połowie planka; działa w Chrome
  na Androidzie. Ukryty w implementacji, bez komunikatów dla użytkownika.
- **WebAudio wymaga gestu** — kontekst audio startuje na „Rozpocznij trening"; sygnały:
  tiki 3-2-1 przed końcem interwału + ton zmiany fazy (wysoki = ćwiczenie, niski = przerwa).
- **`navigator.vibrate`** działa na Pixelu (Android/Chrome); iOS nie wspiera — bez znaczenia.
