---
id: 003
title: Model rozciągania — ćwiczenie, plan treningowy, sesja i reguły streaka
type: grilling
status: closed
assignee: mateusz
blocked_by: []
---

## Pytanie

Moduł wzorowany na Bend/Crimpd. Baza ćwiczeń będzie zasilona ręcznie opisanymi ćwiczeniami (z
możliwością dodania zdjęć/grafik) i rozszerzana z czasem.

Do rozstrzygnięcia:

- **Ćwiczenie**: co je opisuje? Nazwa, opis, grafika — ale też czym jest jego „dawka"? Ustalono, że
  plan musi wyrazić: czas trwania (plank 45 s), liczbę powtórzeń w secie, liczbę setów, długość
  przerwy. Czy te parametry należą do **ćwiczenia**, czy do **pozycji w planie**? (Ten sam plank
  może być 45 s w jednej rutynie i 90 s w innej — to sugeruje odpowiedź, ale trzeba ją nazwać.)
- Czy istnieją ćwiczenia **na czas** i **na powtórzenia** jako różne byty, czy jeden z opcjonalnymi
  polami?
- **Plan treningowy** (rutyna): uporządkowana lista pozycji. Czy plan jest szablonem, z którego
  powstaje **sesja** (wykonanie), czy sesja jest po prostu planem z odhaczonymi pozycjami? Czy
  zapisujemy, co faktycznie zrobiłem, jeśli odpuściłem trzecie ćwiczenie?
- **Streak** — najtrudniejsza część, bo od jego reguł zależy cel „utrzymaj 95%":
  - Co *liczy się* jako dzień streaka? Jakakolwiek sesja? Ukończona sesja? Minimalny czas?
  - Czy są dni wolne (rest days) wpisane w plan — i czy zaplanowany dzień wolny łamie streak?
  - Czy istnieją „zamrożenia"/dni ulgi, jak w Duolingo?
  - Streak liczony w dniach kalendarzowych — a co z sesją o 1:00 w nocy?
  - Jak z tego powstaje **procent** (95% czego? dni w roku? zaplanowanych dni?).
- **Rekomendacje ćwiczeń** z pierwotnego pomysłu: skąd się biorą? Rotacja? Ręcznie ułożony
  harmonogram? Czy to w ogóle jest w zakresie planu, czy mgła na później?

## Odpowiedź

Rozstrzygnięte grillingiem 2026-07-13.

**Moduł jest szerszy niż rozciąganie: treningi domowe z typami.** Trening ma pole `type`
(`stretching`, `strength`, `hangboard`, …), a strategie celów są parametryzowane typem — cel może
mierzyć streak wyłącznie na rozciąganiu. Zamiast `stretching.streakDays` z kontraktu kręgosłupa
strategie nazywają się `training.qualifiedDays {type}` (frekwencja) i `training.sessions {type}`
(licznik) — sama mechanika kręgosłupa bez zmian.

**Ćwiczenie vs dawka.** `Exercise` to czysta treść (nazwa, opis, zdjęcia/grafiki) — zero parametrów
wykonania. Dawka mieszka w pozycji treningu (ten sam plank: 45 s w jednej rutynie, 90 s w innej).
Bez podziału na ćwiczenia „na czas" i „na powtórzenia" — jeden byt z polami XOR.

**Plan vs sesja.** `Routine` jest szablonem wielokrotnego użytku; `Session` osobnym zapisem
wykonania z odhaczkami per pozycja. Nie zapisujemy faktycznych wartości („zrobiłem 30 s zamiast
45 s") — tylko zrobione/nie. Sesja wskazuje pozycje szablonu **przez referencję, nie kopię**;
świadomy koszt: edycja rutyny po fakcie zmienia znaczenie starych sesji (akceptowalne — jeden
użytkownik, rzadkie edycje). „Pełny trening" jest pochodną (wszystkie pozycje odhaczone), nie
flagą.

**Encje (nazwy EN):**

```
Exercise
  name, description, media[]

Routine
  name
  type          stretching | strength | hangboard | …
  items[]       → RoutineItem

RoutineItem
  exerciseRef
  sets
  duration_s XOR reps
  rest_s
  load_kg?      opcjonalne, może być ujemne (odciążenie)
  order

Session
  startedAt     datetime rozpoczęcia — jego DATA decyduje o dniu
  routineRef
  itemsDone[]   odhaczki per RoutineItem
  notes?
```

**Reguły streaka / frekwencji:**

- **Dzień kwalifikowany** = istnieje ≥ 1 **w pełni ukończona** sesja danego typu z tą datą. Reguła
  binarna: sesja przerwana nie liczy się (zostaje w historii). Dwie sesje jednego dnia = jeden
  dzień. Zero progów czasowych.
- **Dzień sesji = data rozpoczęcia**, nie zakończenia; bez sztucznych cutoffów o 3:00.
- **Cel „95%" = frekwencja, nie klasyczny streak**: CUMULATIVE na `training.qualifiedDays {type}`
  z targetem `0,95 × dni kalendarzowe upłynięte` (narastająco, zgodnie z kręgosłupem).
- **Bez harmonogramu, rest days i zamrożeń.** Luz jest wbudowany w target: 95% ≈ 18 dni wolnego
  w roku. Cel frekwencyjny ma sens tylko dla nawyków codziennych; typy 2–3×/tydzień (siła,
  chwytotablica) mierzy się licznikiem sesji (`training.sessions {type}` / CUMULATIVE). Dzięki temu
  encja harmonogramu nie istnieje.
- **Streak motywacyjny** („aktualny streak: 37 dni") to czysta funkcja liczona na żywo per typ —
  kolejne dni z pełnym treningiem, wpadka zeruje. Bez własnego bytu, bez zamrożeń. Dopisanie
  wczorajszej sesji po fakcie „naprawia" streak — cecha, spójna z retroaktywnością kręgosłupa.

**Odłożone:**

- **Rekomendacje ćwiczeń** → mgła na mapie. Substrat (biblioteka ćwiczeń + typy) już jest; czy
  będzie rotacja, podpowiedzi, czy nic — nieznane i nic dziś od tego nie zależy.
- **Odtwarzacz treningu** (auto-stoper prowadzący przez sesję i odhaczający pozycje) — kwestia UI;
  wygradowała do ticketu prototypowego
  [012](012-prototyp-odtwarzacza-treningu.md).
