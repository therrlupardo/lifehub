---
id: 005
title: Import i aktualizacja bazy piłkarskiej — pipeline i przycisk „aktualizuj dane"
type: grilling
status: open
assignee:
blocked_by: [001]
---

## Pytanie

Jak dane z wybranego źródła ([ticket 001](001-zrodlo-danych-pilkarskich.md)) **trafiają do Postgresa
i jak się je odświeża**?

Do rozstrzygnięcia:

- **Schemat docelowy** — `Player`, `Club`, `Competition`, `Spell`/`Transfer`, `Trophy`, `Coach`
  i relacje. Na ile trzyma się kształtu źródła, a na ile jest własny (i tłumaczony przy imporcie).
- **Tożsamość rekordu.** Klucz naturalny ze źródła czy własny? To przesądza, czy odświeżenie może
  być przyrostowe i czy `playerId` zapisany w pytaniu sprzed pół roku dalej wskazuje tego samego
  piłkarza. **Krytyczne** — pytania w bibliotece trzymają `playerId` na stałe.
- **Przebieg importu** — jednorazowy skrypt, target Nx, czy endpoint w aplikacji. Ile trwa,
  ile waży, czy da się go uruchomić na Raspberry Pi.
- **Aktualizacja** — przycisk „aktualizuj dane" dla admina. Pełny reimport czy różnicowy?
  Co z rekordami, które ze źródła zniknęły? Czy import może wywrócić istniejące pytania.
- **Braki i poprawki ręczne.** Jeśli źródło nie zna piłkarza albo ma błąd, czy da się dopisać/
  poprawić ręcznie — i czy taka poprawka przeżyje kolejny import.
- **Indeksy pod autocomplete** — czego potrzeba, żeby filtrowanie po frazie odpowiadało w ~50 ms
  przy pełnej bazie. Wyszukiwanie musi ignorować diakrytyki.

## Odpowiedź
