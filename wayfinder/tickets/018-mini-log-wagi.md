---
id: 018
title: Mini-log wagi ciała — model pomiaru i cel wagowy w kręgosłupie
type: grilling
status: open
assignee:
blocked_by: []
---

## Pytanie

Wygraduowany z [modelu kaloryczno-przepisowego (016)](016-model-kaloryczny.md): jedyny realny
cel roczny w okolicy jedzenia to **waga** („zgubić/utrzymać X kg"), a waga to pomiar ciała,
nie jedzenia — dostaje własny mini-log poza modułem kalorycznym.

Do rozstrzygnięcia:

- **Model pomiaru**: czy `WeightMeasurement(data, kg)` wystarcza? Jeden pomiar dziennie czy
  wiele (rano/wieczorem)? Skąd wpis — tylko ręcznie, czy kiedyś z wagi/Garmina (pole `source`
  jak w [013](013-model-treningow-nie-wspinaczkowych.md))?
- **Test kręgosłupa**: cel „zejdź do X kg" to THRESHOLD *w dół* — dotychczasowy THRESHOLD
  („pierwsza droga na 8") jest w górę. Czy kształt THRESHOLD obsługuje kierunek, czy trzeba
  go poszerzyć? A „utrzymaj wagę X ±2 kg przez rok" — to (podobnie jak „średnio X kcal"
  z testu w 016) kształt utrzymaniowy, którego kręgosłup nie zna. Który wariant celu
  faktycznie ma sens na 2026/2027 — i czy kręgosłup wymaga zmian *teraz*?
- **Strategia**: np. `body.weight` — co zwraca (ostatni pomiar? min/max w roku?) i jak
  współgra z zamrożeniem na koniec roku.
