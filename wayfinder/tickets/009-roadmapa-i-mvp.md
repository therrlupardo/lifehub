---
id: 009
title: Roadmapa i zakres MVP
type: grilling
status: closed
assignee: mateusz.buchajewicz
blocked_by: [001, 002, 003, 004, 006, 007, 008, 013, 014, 016, 017, 018, 019]
---

## Pytanie

Ostatni ticket na mapie — jego zamknięcie domyka cel: **plan analityczny gotowy, można siadać do
kodu.**

Do rozstrzygnięcia:

- Co wchodzi do **MVP**, czyli do pierwszej wersji, której Mateusz *faktycznie zacznie używać
  codziennie*? (Kryterium jest brutalne: wersja, która nie zastąpi Notion i Bend w codziennym
  użyciu, jest martwa.)
- **Kolejność budowy.** Skoro kręgosłup celów jest sercem produktu, czy pierwszy pionowy plaster to
  „cele + jedno źródło danych"? Które źródło — wspinaczka (najczęściej używana, ale ręczna) czy
  rozciąganie (streak, powiadomienia, najwięcej ruchomych części)?
- Kiedy dokłada się **Strava**, kiedy **kalorie** (dziś odłożone), kiedy **książki**.
- Jak wygląda **migracja z Notion** i w którym momencie następuje — bo dopóki wspinaczka jest w
  Notion, Mateusz ma dwa źródła prawdy.
- Co jest **pierwszym momentem, w którym aplikacja jest lepsza niż to, co jest dziś** — i jak szybko
  da się do niego dojść.

Wynik: dokument roadmapy z etapami, każdy z jasnym kryterium „skończone".

## Odpowiedź

Roadmapa jako sekwencja pionowych plastrów, każdy z twardym kryterium domknięcia. Pełny dokument:
[docs/roadmap.md](../../docs/roadmap.md).

**Granica MVP.** Brutalne kryterium („używam codziennie zamiast Notion i Bend") wymusza, by MVP
obejmowało **oba** codzienne nawyki. MVP = cele + wspinaczka + rozciąganie. Sam plaster wspinaczki
zastępuje Notion (2–3×/tydz.), ale dopiero rozciąganie z pushem i odtwarzaczem zastępuje Bend
(codziennie).

**Kolejność budowy:**
- **Etap 0 — szkielet chodzący**: najcieńszy deploy (auth + PWA shell + pusta baza + pełny
  pipeline CI→GHCR→Pi→tunel), żeby odkryć ryzyka hostingu, zanim jest co testować. Świadomie
  opisany w roadmapie mimo że realizacja należy do wysiłku implementacyjnego (mapa = plan).
- **Etap 1 — cele + wspinaczka (MVP-A)**: pierwszy pionowy plaster, bo kręgosłup celów jest sercem
  produktu; wspinaczka jako pierwsze źródło (najbogatsze dane, zero treści, prototypy gotowe).
  **Migracja 272 sesji z Notion wchodzi w tym etapie** — cel roczny 2026 od razu pokazuje sensowny
  stan narastający, Notion porzucony tego samego dnia (jedno źródło prawdy natychmiast).
- **Etap 2 — rozciąganie (MVP-B)**: domyka MVP, zastępuje Bend; najwięcej ruchomych części
  (streak, odtwarzacz, Web Push, scheduler), dlatego drugi, nie pierwszy.

**Po MVP** (od najtańszego/najlepiej wpiętego w cele do najdroższego/najluźniejszego):
książki (etap 3, domyka triadę celów rocznych) → kalorie+waga (etap 4, świadomie odłożony blok)
→ aktywności nie-wspinaczkowe (etap 5) → Strava (etap 6, warunkowo — nadal wymaga niekupowanej
subskrypcji).

**Pierwszy moment przewagi nad status quo:** koniec etapu 1 — nowa sesja wspina się szybciej niż
w Notion, a cel roczny liczy się na żywo z pełnej historii.

Wszystkie modele modułów były już rozstrzygnięte na mapie, więc roadmapa jest sekwencją
implementacji, nie zbiorem otwartych decyzji. Zamknięcie tego ticketu **domyka cel mapy**: plan
analityczny (model domeny + wybór stacku + roadmapa) jest kompletny — można siadać do kodu.
