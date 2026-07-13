---
id: 011
title: Prototyp ekranu szybkiego wprowadzania sesji wspinaczkowej
type: prototype
status: open
assignee:
blocked_by: []
---

## Pytanie

Model sesji jest rozstrzygnięty (czysty histogram: `SessionEntry(grade?, count)`, pole
`discipline`, opcjonalne czas/kcal/notatki — ticket 002). Teraz pytanie „jak to ma wyglądać
i zachowywać się": ekran używany *na ściance, jedną ręką, spoconym palcem*, najczęściej otwierany
widok całej aplikacji.

Do rozstrzygnięcia prototypem (przez /prototype, kilka radykalnie różnych wariantów):

- **Mechanika inkrementacji**: siatka kafelków 1–9 + „Spec", tap = +1? Długie przytrzymanie = -1?
  Stepper per trudność? Co minimalizuje pomyłki spoconym palcem?
- **Kiedy powstaje sesja**: pierwszy tap dnia tworzy sesję automatycznie, czy jawne
  „rozpocznij sesję"? Co z korektą po fakcie (wczorajsza sesja)?
- **Czas/kcal/notatki**: wpisywane na ściance czy domykane później w domu? Czy ekran w ogóle je
  pokazuje?
- **Offline**: ścianka może mieć słaby zasięg — czy prototyp musi pokazać zachowanie bez sieci
  (kolejkowanie), czy to pytanie na później (stack, ticket 008)?

Wynik: wybrany wariant UI jako asset podlinkowany z ticketu.
