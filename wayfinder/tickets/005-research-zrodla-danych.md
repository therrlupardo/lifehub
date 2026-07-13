---
id: 005
title: Research — darmowe źródła danych do zasilenia baz (jedzenie, ćwiczenia, książki)
type: research
status: open
assignee:
blocked_by: []
---

## Pytanie

Wartość Bend/Crimpd i MyFitnessPal leży w **treści**, nie w kodzie. Zanim zdecydujemy, ile trzeba
wpisać ręcznie, sprawdzamy, co da się dostać za darmo.

Do zbadania (AFK, wynik jako dokument w `docs/`):

- **Open Food Facts**: jakość i pokrycie polskich produktów (bo to je realnie skanujesz w Biedronce),
  API vs zrzut całej bazy do własnego Postgresa, licencja, czy jest wyszukiwanie po kodzie kreskowym,
  czy makroskładniki są kompletne. To decyduje, czy moduł kaloryczny jest realny.
- **Bazy ćwiczeń**: czy istnieje darmowy, otwarcie licencjonowany zbiór ćwiczeń rozciągających /
  mobilizacyjnych z opisami i grafikami (np. wger, Free Exercise DB), którym można zasilić bazę
  startową — czy wszystko trzeba opisać samemu.
- **Bend / Crimpd**: czy da się wyeksportować własne dane (historia sesji, streak) z wykupionego
  Bend, żeby nie zaczynać od zera.
- **Książki**: czy jest darmowe API do metadanych po ISBN/tytule (Open Library, Google Books), żeby
  dodanie książki było jednym skanem, a nie formularzem.
- **Skale wspinaczkowe**: czy istnieje gotowa, otwarta tabela mapowań skal (Font / V / Kurtyka),
  przydatna, jeśli ticket „Model sesji wspinaczkowej" pójdzie w stronę skali jako bytu.

Dla każdego źródła: licencja, sposób pobrania, rozmiar, i czy nadaje się do wrzucenia do bazy raz na
starcie (seed) czy do odpytywania na żywo.
