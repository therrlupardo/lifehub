---
id: 011
title: Prototyp kreatora miesiąca
type: prototype
status: open
assignee:
github: #85
blocked_by: [006, 007]
---

## Pytanie

Jak ma **wyglądać i się zachowywać** kreator miesiąca, żeby comiesięczna sesja (~60 transakcji
z wyciągu + kilka ręcznych + ~5 stanów kont) zamykała się w kilkanaście minut?

Kroki z wejścia: wgranie wyciągu → stany kont → wydatki (kategoryzacja) → przychody i zwroty
→ transakcje ręczne → podsumowanie i notatka.

Do sprawdzenia na prototypie (`/prototype`, na zanonimizowanej próbce z października):

- Kolejność kroków i czy da się przerwać i wrócić (zapis stanu w trakcie).
- UX kategoryzacji wielu transakcji: grupowanie po kontrahencie, akcje zbiorcze, „zawsze tak”.
- Ekran podsumowania: jak pokazać różnicę i co z nią można zrobić.
- Pierwsze uruchomienie (inicjalne stany kont, rejestr kont).

**Asset (wczesny, przed rozstrzygnięciem ticketów blokujących):**
[prototypes/025-finanse.html](../../../prototypes/025-finanse.html), opis wariantów w
[prototypes/NOTES-025.md](../../../prototypes/NOTES-025.md).

**Wczesny werdykt (przegląd 2026-11-05):** wariant B (po kontrahencie) z rozwijanym wierszem
i wyjątkami per pozycja; konta i kategorie definiowane poza kreatorem (ekran przy dashboardzie); zwroty bez powiązania z wydatkami
(poza MVP); ostatni krok to „Podsumowanie”. Szczegóły w NOTES-025 → Werdykt.

## Odpowiedź
