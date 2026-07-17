---
id: 019
title: Prototyp ekranu sesji zawodów — krok 2 generowany z konfiguracji formatu
type: prototype
status: closed
assignee: mateusz.buchajewicz
blocked_by: []
---

## Pytanie

Wygraduowany z [modelu skal trudności (017)](017-model-skal-trudnosci.md): model sesji zawodów
jest rozstrzygnięty (format konfigurowalny per sesja: liczba zon 1–2, czy liczymy flashe, liczba
dróg; `CompetitionEntry(position, zonesReached, top, flash)`), ale **jak to konkretnie
zwizualizować** — do rozstrzygnięcia prototypem (przez /prototype), zgodnie z życzeniem Mateusza
z grillingu 017.

Do rozstrzygnięcia prototypem:

- **Krok 1**: „Zawody" jako opcja w dropdownie skal (po wyborze boulderingu) + konfiguracja
  formatu pod spodem (zony, flashe, liczba dróg) — jak to upakować, żeby nie przytłoczyć
  zwykłego przypadku „wybieram Murall i lecę"?
- **Krok 2**: lista X pozycji wygenerowana z konfiguracji — jak wyglądają checkboxy
  zone/zone2/top/flash per pozycja? Co przy 30+ boulderach kwalifikacji? Zależności między
  checkboxami (top bez zony? flash implikuje top?) — egzekwować w UI czy zostawić wolność?
- **Krok 3**: podsumowanie sesji zawodów — histogram traci sens przy max=1 na pozycję
  (ustalone w [011](011-prototyp-wprowadzania-sesji.md)); co zamiast niego (suma topów/zon,
  punktacja wg wybranej reguły)?

Kontekst UI: trzyetapowy stepper z [011](011-prototyp-wprowadzania-sesji.md) — prototyp zawodów
to wariant tego steppera, nie osobny ekran. Istniejący asset:
[prototypes/011-wprowadzanie-sesji.html](../../prototypes/011-wprowadzanie-sesji.html).

Wynik: wybrany wariant UI jako asset podlinkowany z ticketu.

## Odpowiedź

Rozstrzygnięte prototypem w dwóch rundach, 2026-07-17. Asset:
[prototypes/019-sesja-zawodow.html](../../prototypes/019-sesja-zawodow.html)
(runda 2; szczegóły i historia rund w
[prototypes/NOTES-019.md](../../prototypes/NOTES-019.md)).

**Krok 1 — wejście w zawody osobnym trybem, nie skalą.** Nad wyborem skali stoi segment
**Trening / 🏆 Zawody**; „Zawody" w dropdownie skal (propozycja z 017) odpadły na rzecz
jawnego trybu. Po wyborze zawodów pod segmentem rozwija się panel konfiguracji formatu:
zony na drodze (1/2), czy liczymy flashe, liczba dróg — z niego generuje się krok 2.
Zwykły przypadek „wybieram Murall i lecę" pozostaje nietknięty: tryb Trening pokazuje
tylko dropdown skal.

**Krok 2 — „pasek poziomu": wynik pozycji to poziom, nie checkboxy.** Kluczowe ustalenie
semantyczne: zone'y i top są zawsze uporządkowane (zona 2 zawiera zonę 1, top zawiera
obie zony, flash zawiera top), więc wynik drogi to **jeden poziom na drabince**
`nic < zona [< zona 2] < top [< flash]`. UI: pionowa lista dróg, każdy wiersz to
pełnowierszowy pasek segmentów (Z1 · Z2 · Top · Flash, skład wynika z konfiguracji);
tap na segment ustawia wynik „do tego szczebla" i wypełnia wszystko po drodze, tap na
aktywnym szczeblu cofa o jeden. Kaskada jest **egzekwowana w UI** — stan niespójny
(top bez zon) jest niewyrażalny. U góry ekranu pigułki z licznikami na żywo:
topy x/N, zony, flashe.

**Krok 3 — mapa dróg + kafle + metadane.** Kolorowa mapa wszystkich pozycji (kwadrat
per droga w kolorze najwyższego wyniku; tap wraca do edycji), kafle Topy x/N / Zony /
Flashe, metadane jak w zwykłej sesji (czas HH:MM:SS, kcal, notatki). Bez histogramu
(ustalone w 011) i bez wbudowanej punktacji — wynik-najpierw z przełączalną regułą
punktacji (runda 1, wariant B) nie wszedł do werdyktu.

**Odrzucone po drodze:** pager „jedna droga na raz" (bouldery robi się w dowolnej
kolejności); gęsta macierz checkboxów (etykiety tylko w nagłówku, półpuste chipy
nieczytelne); przycisk cykliczny (3 tapy na topa, łatwo przestrzelić); pełna wolność
checkboxów (sprzeczna z semantyką wyników).

**Wsad do modelu (017 bez zmian, doprecyzowanie zapisu):** encja
`CompetitionEntry(position, zonesReached, top, flash)` zostaje; UI produkuje poziom,
z którego pola wyliczają się jednoznacznie — dane w bazie są zawsze spójne z drabinką.
