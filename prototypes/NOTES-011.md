# Prototyp 011 — ekran szybkiego wprowadzania sesji wspinaczkowej

**Pytanie:** jak ma wyglądać i zachowywać się najczęściej używany ekran aplikacji —
wprowadzanie histogramu przejść na ściance, jedną ręką, spoconym palcem.

**Artefakt:** [011-wprowadzanie-sesji.html](011-wprowadzanie-sesji.html) — otwórz lokalnie
albo na telefonie: https://claude.ai/code/artifact/ac34c85d-504d-4bfc-a395-334820895c08
(warianty: strzałki ←/→, pasek na dole albo `?variant=A|B|C`).

Warianty celowo kłócą się o wszystkie osie z ticketu:

| Oś | A — Siatka kafelków | B — Formularz ze stepperami | C — Jeden wielki przycisk |
|---|---|---|---|
| Inkrementacja | tap kafelka = +1, przytrzymanie = −1 | steppery −/+ per trudność | wybór trudności chipem, wielki przycisk = +1 |
| Powstanie sesji | auto przy pierwszym tapie | jawne „Rozpocznij" (data + dyscyplina) | auto; przełącznik Dziś/Wczoraj |
| Cofanie pomyłki | przytrzymanie kafelka | przycisk − | „Cofnij" na stosie + log tapnięć |
| Czas/kcal/notatki | arkusz „Domknij sesję…" (można odłożyć) | inline na tym samym ekranie | brak — domykasz w domu |
| Offline | chip online/offline z licznikiem kolejki | nie pokazany | nie pokazany |

## Werdykt (2026-07-14)

**Wygrywa B z modyfikacjami** — docelowo trzyetapowy stepper:

1. **Nowa sesja**: kiedy (domyślnie dziś, plus dowolna data wstecz — nie tylko „Wczoraj"),
   dyscyplina i skala trudności (dropdown); dyscyplina i skala pamiętają ostatni trening.
2. **Lista dróg**: steppery −/+ jak w B, bez metadanych. Wyjątek zawody: checkboxy
   zone/top/flash per pozycja — do zaprojektowania po tickecie 017.
3. **Metadane**: czas **HH:MM:SS** (nie minuty), kcal, notatka + histogram-podsumowanie
   (jedyny ocalały element z C; przy zawodach inna forma podsumowania).

Odrzucone: long-press = −1 z A (nieintuicyjny), cały koncept C (log tapnięć z timestampami —
wpis powstaje po treningu, nie w trakcie). Offline traci na znaczeniu przy wpisie po treningu.

Nowe odkrycie: potrzeba wielu skal trudności (oficjalne, customowe, zawody) → ticket
[017](../wayfinder/tickets/017-model-skal-trudnosci.md), rewizja decyzji „goły int 1–9" z 002.

Pełna odpowiedź w tickecie:
[011-prototyp-wprowadzania-sesji.md](../wayfinder/tickets/011-prototyp-wprowadzania-sesji.md).
