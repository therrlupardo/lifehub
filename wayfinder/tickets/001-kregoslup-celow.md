---
id: 001
title: Kręgosłup celów — jak roczny cel mierzy postęp z dowolnego modułu
type: grilling
status: open
assignee:
blocked_by: []
---

## Pytanie

To jest serce produktu i dlatego pierwszy ticket na mapie. Cel roczny brzmi „utrzymaj 95% streaka",
„zrób 60 treningów wspinaczkowych", „przebiegnij 500 km" — trzy zdania o zupełnie różnych rzeczach,
które muszą być mierzone **jednym mechanizmem**, bo inaczej każdy nowy moduł będzie wymagał
dopisania nowego rodzaju celu.

Do rozstrzygnięcia:

- Jaka jest **wspólna abstrakcja**, którą moduły wystawiają, a cele konsumują? Strumień zdarzeń?
  Nazwane metryki agregowane po czasie? Coś innego?
- Jakie **rodzaje celów** istnieją: suma (500 km), licznik (60 sesji), odsetek (95% streaka), próg
  osiągnięty raz (pierwsza droga na 8), utrzymanie nawyku? Czy da się je sprowadzić do jednego
  kształtu, czy to naprawdę różne byty?
- Cel jest **roczny** — ale czy postęp liczymy narastająco, czy w oknach (tygodniowo/miesięcznie)?
  Co się dzieje z celem, gdy rok się kończy? Przenosi się? Archiwizuje?
- Czy cele mogą być **ręczne** (bez podpiętego modułu — np. „przeczytaj 12 książek", gdzie i tak
  odhaczam ręcznie)? Jak ręczne i automatyczne współistnieją?
- Czy postęp jest **liczony na żywo z surowych danych**, czy materializowany (snapshot dzienny)?
  To decyduje o tym, czy da się pokazać „jak szedłeś przez rok" i ile kosztuje dashboard.

Odpowiedź jest kontraktem, do którego dostosują się wszystkie pozostałe modele domeny.
