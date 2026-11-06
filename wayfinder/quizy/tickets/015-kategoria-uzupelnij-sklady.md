---
id: 015
title: Kategoria — Uzupełnij składy (historyczny mecz z lukami)
type: grilling
status: open
assignee:
blocked_by: [003, 001]
---

## Pytanie

Jak wygląda **kontrakt typu „Uzupełnij składy"** — historyczny mecz, z 22 piłkarzy wyjściowych
usuwamy X nazwisk (typowo połowa z każdej drużyny), uczestnicy odgadują brakujące.

**Ten typ jest ostatni w kolejności z konkretnego powodu:** składy wyjściowe historycznych meczów to
zupełnie inny zbiór danych niż baza piłkarzy i darmowe źródła mają je szczątkowo. Pierwsze pytanie
tego ticketu jest więc egzystencjalne — jeśli
[research](001-zrodlo-danych-pilkarskich.md) potwierdzi brak danych, ten typ albo znika, albo staje
się formatem z **ręcznie wklejanym składem**, co czyni go najdroższym w użyciu mimo prostego modelu.

Cztery rzeczy do rozstrzygnięcia:

1. **Widok hosta** — dwie jedenastki. Jako **formacja na boisku** czy lista? Formacja wymaga pozycji
   każdego piłkarza, czyli kolejnej porcji danych, której może nie być. Jak oznaczamy luki i jak
   odsłaniamy trafienia.
2. **Widok uczestnika** — autocomplete na konkretną lukę. Czy uczestnik widzi cały skład u siebie,
   czy tylko „luka 3: bramkarz Milanu".
3. **Kształt odpowiedzi** — mapa luka → `playerId`. Czy wszystkie luki naraz, czy po kolei.
4. **Punktacja** — punkt za lukę. Bonus za komplet jednej drużyny?

Plus:

- **Skąd bierze się mecz** — z danych czy z ręcznego wklejenia przez autora. Jeśli ręcznie: jak
  autor wskazuje 22 piłkarzy szybko, żeby nie było to półgodzinne klikanie.
- **Kontekst meczu** — data, rozgrywki, wynik. Ile pokazujemy (za dużo = zdradza skład).

## Odpowiedź
