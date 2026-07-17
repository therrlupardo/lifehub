# Prototyp 012 — odtwarzacz treningu (auto-stoper prowadzący przez sesję)

**Pytanie:** jak wygląda i zachowuje się odtwarzacz, który po starcie treningu sam prowadzi
przez serie i przerwy, odhaczając pozycje — telefon leży na podłodze podczas rozciągania.

**Artefakt:** [012-odtwarzacz-treningu.html](012-odtwarzacz-treningu.html) — otwórz lokalnie
albo na telefonie: https://claude.ai/code/artifact/e92e8394-3a99-4563-851a-7c277f3172e6.
Aktualny plik to **v2 po werdykcie** (jedna scalona wersja); tabela niżej opisuje trzy
warianty z pierwszej rundy — zachowana jako zapis, o co się kłóciły.

Wspólny język kolorów we wszystkich wariantach: **zieleń = ćwiczenie, indygo = przerwa,
bursztyn = seria na powtórzenia**. Rutyna demo miesza ćwiczenia na czas i na powtórzenia
(model z ticketu 003: `Routine → RoutineItem`, dawka w pozycji).

Warianty celowo kłócą się o wszystkie osie z ticketu:

| Oś | A — Wielki zegar | B — Playlista | C — Autopilot |
|---|---|---|---|
| Widoczność z podłogi | maksymalna: cały ekran = kolor fazy, cyfry ~30vw | słaba (świadomie): lista z timerem na karcie | duża: kolor fazy + karta, mniejsze cyfry |
| Ekran przerwy | „Oddychaj" + wiersz „Następne: …" | ten sam widok listy, kursor na wierszu przerwy | duża karta zapowiedzi następnego ćwiczenia z opisem |
| Powtórzenia bez czasu | tap w cały ekran = seria zrobiona | przycisk „Zrobione ✓" w bieżącym wierszu | **auto po szacowanym czasie** (3 s/powt.) + „Skończyłem wcześniej" |
| Pauza | tap w zegar / w ekran | przycisk ⏸ w nagłówku | tap → nakładka z kontrolkami (auto-chowana po 4 s) |
| Cofnięcie („jednak nie zrobiłem") | przycisk „↩ Cofnij" o krok | tap w dowolny odhaczony wiersz cofa tam kursor | „↩ Wróć krok" w nakładce |
| Porzucenie | „Zakończ ✕" → arkusz potwierdzenia | „Zakończ trening" na dole listy | „Przerwij trening" w nakładce |
| Dźwięk/wibracje | tiki 3-2-1 + ton zmiany fazy | tylko sygnał końca przerwy | pełny język: ton wysoki/niski per faza, podwójny na 5 s przed końcem |

Wspólne dla wszystkich (ustalenia techniczne PWA, nie do wyboru):

- **Wake Lock API** — bez `navigator.wakeLock` ekran zgaśnie w połowie planka; działa w Chrome
  na Androidzie, prototyp go używa (chip „ekran nie zgaśnie").
- **WebAudio wymaga gestu użytkownika** — kontekst audio startuje przy „Rozpocznij trening";
  dźwięk w tle/przy zgaszonym ekranie jest niepewny, stąd wake lock jako podstawa.
- **`navigator.vibrate`** działa na Pixelu (Android/Chrome); na iOS nie — nieistotne (PWA na Pixel 8 Pro).
- Przerwany trening: sesja zapisuje się z odhaczkami, ale **nie zalicza dnia** (reguła binarna
  z modelu 003) — ekran końcowy mówi to wprost.

## Werdykt (2026-07-15)

**Wygrywa A (wielki zegar) z modyfikacjami** — plik przepisany na scaloną wersję v2
(warianty B/C usunięte, ten sam URL artefaktu):

- Kontrolki: **3 przyciski ikonowe bez etykiet** — wstecz / start-pauza / dalej. Na krokach
  na powtórzenia środkowy przycisk zmienia się w ✓ „seria zrobiona" (tap w ekran nadal działa).
  „Dalej" **zalicza** serię (skrót „skończyłem wcześniej"), nie pomija.
- **Przycisk „Zakończ" usunięty** — porzucenie treningu nie potrzebuje afordancji na ekranie.
- Z B pożyczone: **licznik czasu do końca treningu w nagłówku** (−MM:SS, na żywo)
  i **progress bar bieżącej serii** pod wielkim zegarem.
- Ekran startowy odchudzony: czas **~pełnych minut** („~15 min"), zero komunikatów
  technicznych — wake lock i audio działają po cichu w implementacji.

Odrzucone: format listy z B („rozlazły", optycznie zawyża liczbę ćwiczeń — serie i przerwy
jako osobne wiersze mylą), cała nakładka tap-menu z C (nieintuicyjna, trudno wrócić do
treningu), auto-zaliczanie powtórzeń po szacowanym czasie (zostaje jawne „zrobione").

Ustalenia techniczne PWA (niezależne od wyboru) — patrz sekcja wyżej: Wake Lock, WebAudio
po geście, wibracje tylko Android.

Pełna odpowiedź w tickecie:
[012-prototyp-odtwarzacza-treningu.md](../wayfinder/tickets/012-prototyp-odtwarzacza-treningu.md).
