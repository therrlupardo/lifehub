---
id: 002
title: Model rdzenia — biblioteka pytań, quiz, rozgrywka, uczestnik, odpowiedź
type: grilling
status: open
assignee:
blocked_by: []
---

## Pytanie

Jak wygląda **model domeny rdzenia**, niezależny od typu pytania i od źródła danych?

Byty do rozstrzygnięcia i ich relacje:

- **`Question`** — żyje w bibliotece, ma typ i konfigurację zależną od typu. Jak przechowujemy
  konfigurację różną per typ: kolumna JSON, tabela per typ, czy coś pośredniego? (Precedens
  w lifehubie: `Activity.metrics` jako worek JSON z kluczami z rejestru w kodzie —
  [ticket 013](../../tickets/013-model-treningow-nie-wspinaczkowych.md)).
- **`Quiz`** — płaska, uporządkowana lista referencji do pytań (rundy są poza zakresem).
  Edycja pytania propaguje się do wszystkich quizów — brak snapshotów, brak wersjonowania.
- **`GameSession`** (rozgrywka) — uruchomienie quizu, nosi kod dołączenia i stan przebiegu.
- **`Participant`** — jedno urządzenie = jeden uczestnik (pojedynczy gracz i drużyna to ten sam
  byt). Nick, bez konta, żyje w obrębie rozgrywki.
- **`Answer`** — odpowiedź uczestnika na pytanie w rozgrywce. Jaki jest **wspólny kształt** dla
  wszystkich typów, skoro raz to jeden `playerId`, raz zbiór `playerId`, raz liczba, raz siatka
  pól? Czy `Answer` jest jedna i polimorficzna, czy jest ich kilka?
- **Werdykt i punkty** — gdzie mieszka wynik weryfikacji i przyznana punktacja, skoro host może
  je nadpisać ręcznie. Czy nadpisanie zostawia ślad (kto/kiedy/dlaczego), czy po prostu zastępuje?

Pytania kontrolne:

- Czy **`Player`, `Club`, `Trophy`** (baza piłkarska) to część tego modelu, czy odrębny, importowany
  schemat, którego domena quizowa tylko dotyka po `playerId`? Rekomendacja do przedyskutowania:
  odrębny — bo jest nadpisywany przy aktualizacji danych.
- Czy quiz i pytania siedzą w tej samej bazie co lifehub (osobny schemat Postgresa), czy w osobnej?
- Jak wygląda cykl życia rozgrywki (utworzona → otwarta na dołączanie → w toku → zakończona)
  i co się dzieje z uczestnikami po zakończeniu.

## Odpowiedź
