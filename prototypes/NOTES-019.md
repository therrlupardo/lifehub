# Prototyp 019 — ekran sesji zawodów (krok 2 generowany z konfiguracji)

**Pytanie:** jak zwizualizować sesję zawodów w trzyetapowym stepperze z prototypu 011 —
konfiguracja formatu w kroku 1, wynik zone/top/flash per pozycja w kroku 2 (także przy 30+
boulderach kwalifikacji), podsumowanie bez histogramu w kroku 3.

**Artefakt:** [019-sesja-zawodow.html](019-sesja-zawodow.html) — otwórz lokalnie
albo na telefonie: https://claude.ai/code/artifact/3fc99e44-c6b0-42f2-ae2e-b59bfc82fa83
(warianty: strzałki ←/→, pasek na dole albo `?variant=A|B|C`).

## Runda 1 — ustalenia (2026-07-17)

Trzy warianty kłóciły się o wszystkie osie (A lista z chipami i kaskadą, B gęsta macierz
z pełną wolnością, C jedna droga na raz z wynikiem wykluczającym). Reakcja Mateusza:

- **Krok 1**: segment Trening/Zawody z B + panel konfiguracji z A.
- **C odpada jako mechanika wejścia** — bouldery robi się w dowolnej kolejności.
- **Kaskada potwierdzona semantyką**: zona 2 zawiera zonę 1, top zawiera zony, flash zawiera
  top — wynik pozycji to *poziom* na drabince, nie niezależne checkboxy.
- **Krok 2**: coś pomiędzy A i B — pełne kolorowe przyciski zamiast checkboxów, ale nie
  półpuste chipy z etykietami.
- **Krok 2, góra**: podsumowanie (liczniki topów/zon/flashy) z B.
- **Krok 3**: całe A + mapa dróg (kolorowe kwadraty) z C.

## Runda 2 — aktualne warianty

Szkielet wspólny (jak wyżej); różni się tylko kontrolka wyniku per droga:

| | A — Pasek poziomu | B — Zbita macierz | C — Przycisk cykliczny |
|---|---|---|---|
| Kontrolka | pełnowierszowy pasek segmentów Z1·Z2·Top·Flash; tap = wynik „do tego szczebla", tap na aktywnym cofa o jeden | tabela ze sticky nagłówkiem, kwadratowe komórki; tap komórki wypełnia kaskadowo wszystko po drodze | jeden pełny kolorowy przycisk z nazwą wyniku i kropkami postępu; tap podbija cyklicznie nic → zona → … → flash → nic |
| Gęstość | ~7 dróg na ekranie | ~11 dróg na ekranie | ~7 dróg na ekranie |
| Koszt wpisu topa (2 zony) | 1 tap | 1 tap | 3 tapy |
| Cofanie pomyłki | tap na aktywnym szczeblu | tap na aktywnej komórce | dokręcenie cyklu do „nic" |

## Werdykt (2026-07-17)

**Wygrywa A — Pasek poziomu.** Pełnowierszowy pasek segmentów Z1·Z2·Top·Flash generowany
z konfiguracji; tap = „wynik do tego szczebla" (wypełnia kaskadowo), tap na aktywnym szczeblu
cofa o jeden. Odrzucone: zbita macierz (etykiety tylko w nagłówku), przycisk cykliczny
(3 tapy na topa, łatwo przestrzelić), pager „jedna droga na raz" z rundy 1 (bouldery robi się
w dowolnej kolejności). Reszta szkieletu jak w rundzie 2 (opis wyżej).

Pełna odpowiedź w tickecie:
[019-prototyp-ekranu-zawodow.md](../wayfinder/tickets/019-prototyp-ekranu-zawodow.md).
