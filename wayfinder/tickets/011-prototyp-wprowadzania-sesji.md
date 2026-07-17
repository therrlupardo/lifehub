---
id: 011
title: Prototyp ekranu szybkiego wprowadzania sesji wspinaczkowej
type: prototype
status: closed
assignee: mateusz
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

## Postęp

**2026-07-14 — prototyp zbudowany, czeka na reakcję Mateusza (HITL).** Trzy strukturalnie
różne warianty w jednym pliku: [prototypes/011-wprowadzanie-sesji.html](../../prototypes/011-wprowadzanie-sesji.html)
(przełączanie `?variant=A|B|C`, strzałki, pasek na dole); na telefonie:
<https://claude.ai/code/artifact/ac34c85d-504d-4bfc-a395-334820895c08>.
Osie, o które warianty się kłócą, i miejsce na werdykt:
[prototypes/NOTES-011.md](../../prototypes/NOTES-011.md).

- **A — Siatka kafelków**: tap = +1, przytrzymanie = −1; sesja auto przy pierwszym tapie;
  metadane w arkuszu „Domknij sesję…" (można odłożyć); symulacja offline z kolejką.
- **B — Formularz ze stepperami**: jawne „Rozpocznij sesję" (Dziś/Wczoraj + dyscyplina);
  steppery −/+; metadane inline; jawne „Zapisz sesję".
- **C — Jeden wielki przycisk**: chip trudności + gigantyczny „+ przejście"; log tapnięć
  z „Cofnij"; metadanych brak (domykasz w domu); histogram na żywo u góry.

Do zamknięcia ticketu potrzebny werdykt: zwycięski wariant (lub miks), rozstrzygnięcie
osi inkrementacja / powstanie sesji / metadane / offline.

## Odpowiedź

Rozstrzygnięte reakcją Mateusza na prototyp, 2026-07-14. **Wygrywa B z modyfikacjami —
docelowo trzyetapowy stepper:**

1. **Nowa sesja**: kiedy (domyślnie dziś; oprócz „Wczoraj" potrzebna opcja dowolnej starszej
   daty), dyscyplina i **skala trudności** — dwa ostatnie pamiętają wybór z poprzedniego
   treningu; skala jako dropdown.
2. **Lista dróg**: steppery −/+ per trudność (jak w B), **bez metadanych**. Wyjątek: sesja
   zawodów — X pozycji z pojedynczymi checkboxami (zone/top, czasem flash) zamiast stepperów;
   ten układ do zaprojektowania osobno, po rozstrzygnięciu modelu skal
   ([017](017-model-skal-trudnosci.md)).
3. **Metadane treningu**: czas w formacie **HH:MM:SS** (nie minuty), kcal, notatka, plus
   podsumowanie kroku 2 (histogram jak w wariancie C; dla zawodów inna forma — histogram
   traci sens przy max=1 na pozycję).

**Rozstrzygnięcia osi:**

- **Inkrementacja**: steppery −/+. Long-press = −1 (wariant A) odrzucony jako nieintuicyjny;
  siatka kafelków z tapowaniem odpada razem z nim.
- **Powstanie sesji**: jawne rozpoczęcie. Kluczowa obserwacja: **wpis powstaje po treningu,
  prawie nigdy w trakcie** — więc timestampy per przejście nie mają sensu, a wariant C
  (log tapnięć) odpada w całości; zostaje z niego tylko histogram jako grafika podsumowania.
- **Metadane**: osobny, ostatni krok — nie inline i nie „domknij później".
- **Offline**: nierozstrzygnięte wprost, ale wpis po treningu (szatnia/dom) znacząco obniża
  stawkę — kolejkowanie na ściance przestaje być krytyczne. Zostaje jako detal implementacji.

**Nowe ustalenie spoza UI**: potrzeba wsparcia wielu skal trudności (oficjalne linowe
i boulderowe, customowe 1–9 / 1–10, formaty zawodów) — podważa decyzję „goły int 1–9"
z [002](002-model-sesji-wspinaczkowej.md); wygraduowane do ticketu
[017 — Model skal trudności](017-model-skal-trudnosci.md).

Asset: [prototypes/011-wprowadzanie-sesji.html](../../prototypes/011-wprowadzanie-sesji.html)
(+ werdykt w [prototypes/NOTES-011.md](../../prototypes/NOTES-011.md)).
