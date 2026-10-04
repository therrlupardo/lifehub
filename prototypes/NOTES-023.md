# Prototyp 023 — panel admina PSK (Poker Starej Kuncera)

**Pytanie:** czy model turnieju PSK i przepływ admina siadają w praktyce. Model obejmuje rundy pozycjonujące → rankingowe, stałą liczbę stołów z rozmiarem ⌈gracze/stoły⌉ (2–6), niewidoczne dopełnianie stołów, bonus za stół, tiebreak, wycofanie, maty i korektę do następnego losowania. Przepływ admina to skład → losowanie → wynik przy stole → ranking.

**Artefakt:** [023-psk-panel.html](023-psk-panel.html). Uruchom przez `open prototypes/023-psk-panel.html` albo pod `http://localhost:8777/023-psk-panel.html`. Skóra aurora, najpierw telefon, motyw śledzi system.

Scenariusze są na pasku na dole albo pod `?s=`:

| s | scenariusz |
|---|---|
| `fresh` | pusty turniej: dodawanie graczy przez autocomplete z rejestru albo nowy gracz |
| `s20` | 20 graczy, 4 stoły po 5 osób |
| `s22` | 22 graczy, 4 stoły: 2 × 6 osób, 2 × 5 osób (domyślny) |
| `mid` | 20 graczy, 4 rundy; gracz wycofany po rundzie 3, więc od rundy 4 jeden stół ma 4 osoby |
| `end` | ostatnia runda do wpisania, potem „Zakończ turniej” i nagroda za maty |

„⚡ Wyniki rundy” losowo wypełnia bieżącą rundę (albo najpierw losuje następną). `{ }` w nagłówku pokazuje surowy stan modelu.

## Co jest w środku

- **Moduł `PSK`** to czysta logika bez DOM, kandydat do `libs/domain`. Funkcje: `draw`, `eliminate`, `setMats`, `resetTable`, `withdraw`, `standings`, `matAward`, `close`.
- **Kreator (zakładka Skład), trzy kroki:**
  1. **Gracze i stoły:** admin podaje wstępną liczbę graczy i liczbę stołów. Podgląd typu „4 stoły: 2 × 6 osób, 2 × 5 osób”. Rozmiar stołu wynosi ⌈gracze/stoły⌉ i musi mieścić się w 2–6; poza tym zakresem losowanie jest zablokowane z komunikatem „za mało / za dużo stołów”.
  2. **Rundy:** pozycjonujące i rankingowe (domyślnie 3 + 5).
  3. **Skład:** autocomplete z rejestru (same imiona, bez dodatkowych podpowiedzi), a dodani gracze jako numerowana lista z ✕. Licznik „22 / 22”. Gdy skład różni się od deklaracji, stoły liczą się z faktycznego składu.

  Pierwsze losowanie blokuje konfigurację i skład oraz ustala rozmiar stołu na cały turniej. Potem można już tylko wycofać gracza (⎋).
- **Stoły:**
  - Rundy pozycjonujące: czysty los, puste miejsca rozkładane po jednym na stół.
  - Rundy rankingowe: bloki według rankingu (pełny remis rozstrzyga los), puste miejsca przy najsłabszym stole, chip „ranga k · +k pkt”.
  - Karta stołu pokazuje tylko prawdziwych graczy i ich liczbę („Stół 3 · 4 osoby”). **Dummy to pojęcie robocze modelu i w UI się nie pojawia.**
- **Wynik stołu** wpisuje się w arkuszu: admin stuka graczy **w kolejności odpadania**, a ostatni w grze automatycznie dostaje 1. miejsce. Przy każdym miejscu widać punkty: 10·(s−p+1), czyli zwycięzca dostaje 10·s. Maty ustawia się stepperem ♛ przy graczu. Wynik można poprawić, dopóki nie wylosowano następnej rundy; potem runda ma kłódkę.
- **Wycofanie w trakcie rundy:** gracz odpada w tym momencie z punktami za zajęte miejsce. Od następnej rundy przy jego stole jest o jedną osobę mniej, a w rankingu zostaje z oznaczeniem „wycof.”.
- **Ranking:** punkty, bonus i liczba 1.…(s−1). miejsc jako tiebreak, ex aequo przy pełnym remisie, kolumna ♛ z matami. Przełącznik „Duży ekran” powiększa ranking do pokazania na TV. Po zamknięciu turnieju pojawia się nagroda za maty (przy remisie wszyscy z maksimum).

## Obserwacje do decyzji (HITL)

- Ręczne zamiany i ponowne losowanie są świadomie niedostępne (decyzja z grillingu).
- Arkusz wyniku łączy kolejność i maty na jednym ekranie. Do sprawdzenia przy realnym stole, czy maty nie lepiej wpisywać osobno na koniec rundy.
- Zbiorcze rankingi między turniejami to temat na później; rejestr graczy ma je tylko umożliwić.

## Werdykt

**2026-10-04, iteracja 1:** ogólnie OK. Zmiany po przeglądzie: dowolna liczba stołów zamiast sztywnych 5-osobowych (krok 1 kreatora to gracze i stoły) oraz Dummy jako pojęcie wyłącznie robocze. Obie wprowadzone w iteracji 2.

**2026-10-04, iteracja 3 — zaakceptowany.** Skład pokazywany jako numerowana lista zamiast chipów, autocomplete bez licznika turniejów. Implementacja: epik #58 (#59–#66).
