---
id: 019
title: Prototyp ekranu sesji zawodów — krok 2 generowany z konfiguracji formatu
type: prototype
status: open
assignee:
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
