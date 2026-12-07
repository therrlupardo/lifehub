# Prototyp 132 — przebieg quizu na dużym ekranie

**Pytanie:** jak wygląda i zachowuje się przebieg quizu na TV (laptop + telewizor), niezależnie od
typu pytania. Ticket: [Prototyp przebiegu quizu na dużym ekranie](https://github.com/therrlupardo/lifehub/issues/132).

**Artefakt:** [132-quiz-przebieg.html](132-quiz-przebieg.html), wersja 2 po werdykcie. Uruchom
`python3 -m http.server 8132 --bind 127.0.0.1` w `prototypes/` i otwórz
`http://127.0.0.1:8132/132-quiz-przebieg.html`.

Dane: 40 pytań z `quiz-pilkarski/quizy/2026/edycja.yaml`, wyeksportowane z banku. Statystyki
(pl-20, rr-16) mają **dane poglądowe** (oznaczone na slajdzie). Wojaże mają listy klubów
przepisane z `notes`. Ze składów tylko le-18 ma pełne dane. Wygląd typów jest roboczy;
rozstrzygają go tickety 133–136.

## Wspólne dla wariantów (do potwierdzenia)

- Przebieg: start → okładka sekcji → 10 pytań → „Odkładamy długopisy” → 10 odpowiedzi →
  następna sekcja → koniec.
- Slajd odpowiedzi pokazuje pytanie mniejszą czcionką, a pod nim odpowiedź dużą. Przy ABC
  podświetla poprawną opcję.
- Scena ma stałe 1920×1080 i skaluje się do ekranu. Tekst pytania ma 64–84 px i zmniejsza się
  sam, gdy się nie mieści.
- Klawisze:
  - → / spacja / PageDown / Enter (pilot): dalej
  - ← / PageUp: wstecz
  - Home: początek sekcji albo jej odpowiedzi
  - Esc: przegląd do skakania (widzi go tylko prowadzący)
  - F: pełny ekran
- Kursor chowa się po 2 s bezruchu.
- Pozycja jest w adresie (`#/2/5`, `#/2/odp/5`), więc odświeżenie nie cofa do startu. W aplikacji
  będzie to ścieżka `quiz.therr.dev/<slug>/2/5`.

## Warianty ramy slajdu z pierwszej rundy (zapis; plik ma już tylko C)

| Oś | A — Pasek | B — Czysto | C — Transmisja |
|---|---|---|---|
| Numer pytania | „3 / 10” w prawym górnym rogu | duża cyfra w rogu i jako znak wodny | lewa szyna z kafelkami 1–10 |
| Nazwa sekcji | lewy górny róg | tylko na okładce | pionowo na szynie |
| Typ i punktacja | pigułki na dole | brak | etykieta nad treścią |
| Postęp w sekcji | brak (tylko numer) | kropki na dole | szyna (zrobione / bieżące) |
| Tryb odpowiedzi | numer zielony + „· odpowiedzi” | zielona cyfra + „odpowiedź” | szyna „Odp.” na zielono |
| Miejsce na treść | średnio | najwięcej | najmniej (−220 px szerokości) |

## Werdykt

**Wygrywa C — Transmisja**, z poprawkami Mateusza (wersja 2):

- **Szyna bez nazwy sekcji.** Dłuższe nazwy psuły układ. Sekcja jest tylko na okładce i na ekranie
  „Odkładamy długopisy”; szyna zostaje z numerami 1–10 i trybem „Pyt.” / „Odp.”.
- **Jasny motyw.** Ciemne tło było mniej czytelne na rzutniku, więc całość jest jasna. Na
  slajdzie odpowiedzi etykieta i bieżący numer zmieniają kolor na zielony.
- **Wymień:** odpowiedzi jedna pod drugą, nie w dwóch kolumnach.
- **Materiał pytania zostaje na slajdzie odpowiedzi:** tabela statystyk, lista trofeów, kluby z
  wojaży i trzy nazwiska ze wspólnego klubu. Odpowiedź jest nad nim, a sam materiał jest
  mniejszy.
- **Treść pytania nie jest ucinana** na slajdzie odpowiedzi (błąd przy ABC z 4 opcjami). Przy
  4 opcjach albo na odpowiedzi opcje są niższe.

Bez zmian, przyjęte w przebiegu: kolejność slajdów, ekrany ramowe, klawisze i pilot, pozycja w
adresie, przegląd pod Esc, chowanie kursora.
