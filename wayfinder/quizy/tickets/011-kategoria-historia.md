---
id: 011
title: Kategoria — Historia (odsłaniane wskazówki, malejące punkty)
type: grilling
status: open
assignee:
blocked_by: [003]
---

## Pytanie

Jak wygląda **kontrakt typu „Historia"** — tekstowego opisu piłkarza lub trenera, rozbijanego na
wskazówki, gdzie im wcześniej zgadniesz, tym więcej punktów. To jedyny typ z mechaniką **czasową**.

Cztery rzeczy do rozstrzygnięcia:

1. **Widok hosta** — wskazówki odsłaniane po kolei. Czy poprzednie zostają widoczne (rosnąca lista),
   czy zastępują się. Ile wskazówek to sensowne maksimum.
2. **Widok uczestnika** — autocomplete piłkarza/trenera. Czy uczestnik może odpowiedzieć w dowolnym
   momencie, czy tylko po odsłonięciu wskazówki. **Czy odpowiedź jest jednorazowa** (strzelasz raz,
   źle = koniec), czy można próbować dalej z niższą pulą punktów. To najważniejsza decyzja tego typu.
3. **Kształt odpowiedzi** — `playerId` (lub `coachId`) plus **moment**: przy której wskazówce padła.
4. **Punktacja** — malejąca. Skąd biorą się liczby: lista punktów per wskazówka ustawiana przez autora,
   czy wzór (start N, minus M za wskazówkę). Czy jest kara za błędną odpowiedź.

Plus:

- **Konfiguracja pytania** — lista wskazówek w kolejności + poprawna odpowiedź. Czy wskazówki mogą
  być generowane z danych (*„rozegrał 342 mecze w Serie A"*), czy autor pisze wszystko ręcznie.
  Statystyki liczbowe są w danych **drugorzędne**, więc realnie może to być tekst ręczny.
- **Tryb tury** — równoległy, ale z odpowiedziami padającymi w różnych momentach. Jak host wie,
  kiedy przejść dalej.

## Odpowiedź
