---
id: 014
title: Kategoria — Herby / Stadiony / Koszulki (pytanie obrazkowe) i przechowywanie plików
type: grilling
status: open
assignee:
blocked_by: [003]
---

## Pytanie

Jak wygląda **kontrakt typu obrazkowego** — zdjęcie herbu, stadionu lub koszulki, potencjalnie
ocenzurowane, do odgadnięcia klubu — oraz **jak w ogóle trzymamy pliki**, czego lifehub jeszcze
nie ma.

Cztery rzeczy do rozstrzygnięcia:

1. **Widok hosta** — obraz na dużym ekranie. Czy cenzura jest odsłaniana stopniowo (kolejne kawałki
   obrazu), czy statyczna.
2. **Widok uczestnika** — autocomplete **klubu**, nie piłkarza. Czy klub jest bytem z tej samej bazy
   i czy ma dość danych, żeby był rozróżnialny na liście.
3. **Kształt odpowiedzi** — `clubId`. Czy dopuszczamy też odpowiedź „stadion X" jako osobny byt.
4. **Punktacja** — ryczałt, ewentualnie malejąco przy stopniowym odsłanianiu.

Plus — **infrastruktura plików, która jest tu prawdziwym kosztem**:

- Skąd biorą się obrazy: upload autora, czy pobierane ze źródła danych (herby bywają w Wikidata —
  sprawdzić przy [researchu](001-zrodlo-danych-pilkarskich.md)). Prawa do zdjęć koszulek i stadionów.
- Gdzie leżą pliki: dysk na Pi, katalog w kontenerze, czy coś zewnętrznego. Jak trafiają do backupu
  (lifehub ma nocny `pg_dump` na dysk USB — pliki nie są w bazie).
- **Narzędzie do cenzurowania** — czy autor kadruje/zamazuje w aplikacji, czy przygotowuje obraz
  poza nią i wgrywa gotowy. To różnica między jednym uploadem a całym edytorem.

Rekomendacja do przedyskutowania: cenzura poza aplikacją, upload gotowego pliku — edytor obrazu
to osobny projekt.

## Odpowiedź
