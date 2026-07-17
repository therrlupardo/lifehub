---
id: 005
title: Research — darmowe źródła danych do zasilenia baz (jedzenie, ćwiczenia, książki)
type: research
status: closed
assignee: mateusz.buchajewicz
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

## Odpowiedź

Pełny raport (wszystkie liczby weryfikowane na żywo 2026-07-14):
[docs/research-zrodla-danych.md](../../docs/research-zrodla-danych.md). Gist per obszar:

- **Open Food Facts — moduł kaloryczny jest realny.** 35,5 tys. produktów z tagiem PL (~68%
  z kompletem makro), ale tag kraju jest crowd-sourcowany — lookup po barcode znajduje więcej
  (np. marki Lidla otagowane jako Niemcy). API darmowe, bez klucza, 15 req/min — aż nadto dla
  jednej osoby. Rekomendacja: **live query po barcode + lokalny cache trafień**; pełne zrzuty
  (12–15 GB) na Pi bezcelowe, opcjonalny seed podzbioru PL to kilkadziesiąt MB. Licencja ODbL
  przy prywatnym self-hoście nie wymusza niczego.
- **Ćwiczenia — jest mocny seed dla stretchingu: Free Exercise DB.** Public domain (Unlicense),
  873 ćwiczenia, w tym **123 stretching/SMR** z instrukcjami i 2 zdjęciami każde, jeden plik JSON
  ~1 MB — pokrywa ~80% repertuaru w stylu Bend. Zastrzeżenia: wszystko po angielsku (jednorazowe
  tłumaczenie ~120 pozycji, ręcznie/LLM-em); **dla hangboardu/wspinaczki otwartej bazy nie ma** —
  własne ~10–20 protokołów i tak trzeba opisać samemu (wartość Crimpd to timery, nie treść).
  wger odpada (4 polskie tłumaczenia, mało grafik, brak stretchingu).
- **Bend/Crimpd — historia częściowo odzyskiwalna.** Crimpd: eksport CSV istnieje, ale za
  paywallem Crimpd+ (~5 USD/mies.) — alternatywnie mail GDPR na support@crimpd.com (realizm
  wysoki). Bend: wbudowanego eksportu brak, tylko mail z żądaniem kopii danych na hello@bend.com
  (realizm średni, zero precedensów); przy małej historii tańsze ręczne przepisanie lub start
  od zera.
- **Książki — skan → metadane działa dla PL+EN.** Kaskada: **Google Books** (darmowy klucz,
  1000/dzień, jedyny pokrywa PL+EN naraz) → **API Biblioteki Narodowej** data.bn.org.pl
  (odkrycie researchu: kompletna bibliografia polska, bez klucza i limitów, ale bez okładek) →
  **Open Library** (duże okładki po CoverID bez limitu) → **e-isbn.pl** (okładki/opisy od
  wydawców, ONIX). Live query + cache na zawsze; lubimyczytac i ISBNdb odpadają.
- **Skale wspinaczkowe — ręczna tabelka.** Żadne otwarte mapowanie nie zawiera skali Kurtyki
  (OpenBeta/sandbag ma Font/V/francuską/UIAA, MIT — wart zapamiętania jako wzorzec modelu:
  wspólny score z zakresami). ~20–25 wierszy z pl.wiki + bedro.eu to ~1 h pracy — jeśli słownik
  w ogóle będzie potrzebny (trudność w modelu to goły int 1–9).
