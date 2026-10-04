# Prototyp 024 — trening łączony (boulder + lina w jednej sesji)

**Pytanie:** jak „Nowa sesja wspinaczkowa" (3-krokowy stepper z [022](022-formularze.html),
skóra **aurora**) obsługuje sesję z **dwiema dyscyplinami naraz** — i jak taka sesja wygląda
na liście historii obok sesji jednodyscyplinowej.

**Artefakt:** [024-trening-laczony.html](024-trening-laczony.html) — `open prototypes/024-trening-laczony.html`
lub `http://localhost:8777/024-trening-laczony.html`. Ekrany: `?v=A|B|C`, strzałki ←/→ albo pasek.
Motyw śledzi system; przycisk „◑ motyw" wymusza jasny/ciemny. Stan tylko w pamięci
(zmiana wariantu resetuje prefill).

| v | ekran | dyscyplina |
|---|---|---|
| A | Nowa sesja (stepper) | **Boulder + lina** — główny wariant |
| B | Nowa sesja (stepper) | sam boulder — baseline jak w 022 |
| C | Historia sesji (karty) | karta łączona vs boulder vs lina |

## Co jest w środku

- **Krok 1 „Kiedy"** — data, **Rodzaj** (Trening / Zawody), **Dyscyplina** jako segment z trzema
  opcjami: **Boulder / Lina / Boulder + lina**. Dla „Boulder + lina" dwa dropdowny obok siebie:
  *Skala — boulder* (Murall 1–9 / Fb) i *Skala — lina* (francuska 4a–8a / UIAA).
  W trybie **Zawody** opcja łączona jest wyszarzona (przełączenie z combo spada na Boulder),
  pod segmentem hint „tylko dla treningu"; w Zawodach pojawia się pole „Nazwa zawodów".
- **Krok 2 „Drogi"** — dla combo **dwa bloki jeden pod drugim: najpierw boulder, potem lina**.
  Każdy ma nagłówek (ikona + dyscyplina + nazwa skali + podsuma „N przejść") i wiersze −/+
  per stopień + „Spec." (bez wyceny). Na dole „Razem przejść" + rozbicie *Boulder: 9 · Lina: 5*.
  Dla jednej dyscypliny — jeden blok bez nagłówka, jak w 022.
  Długie skale (francuska = 19 stopni) pokazują tylko **używany zakres ± 2** z przyciskiem
  „Pokaż całą skalę (+N)".
- **Krok 3 „Metadane"** — czas HH:MM:SS, kalorie i notatka **wspólne** dla całej sesji
  (oznaczone tagiem „wspólne"); **Szczyt sesji per dyscyplina** (dwa kafelki: boulder 6, lina 6b);
  podsumowanie = **dwa mini-histogramy z etykietami** (dyscyplina · skala · liczba przejść).
- **Historia (C)** — karta łączona: badge „Boulder + lina", wspólny czas/kcal w nagłówku,
  pod spodem dwa mini-podsumowania obok siebie (liczba, szczyt, sparkline, zakres skali).
  Obok karty jednodyscyplinowe (jedno mini-podsumowanie na pełną szerokość) do porównania.
- Prefill: boulder 9 przejść (Murall, szczyt 6), lina 5 przejść (francuska, szczyt 6b),
  czas 1:48:00, 720 kcal. Steppery, podsumy, totale i histogramy liczą się na żywo.

## Obserwacje do decyzji (HITL)

- **Długość kroku 2** — dwa bloki pod sobą to ~17 wierszy na telefonie; zawężenie liny do
  używanego zakresu ratuje sprawę, ale pytanie, czy przy pustej sesji (brak historii) zakres
  startowy ma pochodzić z „ostatniego treningu", czy z ustalonego środka skali.
- **Szczyt sesji** — przy combo nie da się wyliczyć jednego szczytu (różne skale), stąd dwa.
  Czy w statystykach/kokpicie sesja łączona zasila oba wykresy (boulder i lina) osobno?
- **Wspólny czas/kcal** — nie dzielimy na dyscypliny. Konsekwencja: statystyki „czas na
  boulderze" vs „czas na linie" nie będą dokładne dla sesji łączonych.
- **Model danych** — sesja z jedną `discipline` + `scale` przestaje wystarczać; combo to raczej
  sesja + 1..2 „bloki" (dyscyplina, skala, histogram). Do rozstrzygnięcia w ADR/CONTEXT.
- **Zawody** — combo wykluczone; czy zmiana Rodzaju na Zawody przy combo ma cicho spadać na
  Boulder (jak tu), czy pytać, którą dyscyplinę zachować (żeby nie zgubić wpisanych dróg)?
- **Karta historii** — dwa mini-podsumowania obok siebie mieszczą się od ~360 px; badge
  z gradientem odróżnia combo, ale warto sprawdzić filtrowanie listy po dyscyplinie
  (combo pasuje do obu filtrów?).

## Werdykt

**2026-10-04 — zaakceptowany.** Układ siada: trzy opcje dyscypliny, dwie skale, dwa bloki histogramu (boulder pierwszy), wspólne metadane i karta „Boulder + lina” w historii. Implementacja w #67.
