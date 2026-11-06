---
id: 001
title: Źródło danych piłkarskich — który zrzut da się zaimportować i co realnie niesie
type: research
status: closed
assignee: Mateusz (sesja agenta)
blocked_by: []
---

## Pytanie

Które **darmowe źródło danych piłkarskich da się zaimportować do własnego Postgresa** i co realnie
pokrywa? To research, nie wybór API — dane muszą być lokalne (autocomplete ~50 ms dla całego pokoju,
weryfikacja warunków to zapytanie po relacjach, którego żadne publiczne API nie oferuje).

Kandydaci do zbadania (lista otwarta): Wikidata / DBpedia, StatsBomb open data, dumpy Transfermarkt
z Kaggle, football-data.org, openfootball, API-Football, Sofascore/FBref (i realia scrapowania).

Dla każdego kandydata odpowiedz na:

1. **Licencja** — czy wolno pobrać zrzut, trzymać go u siebie i używać w prywatnej aplikacji.
   Transfermarkt stoi prawnie na cienkim lodzie — nazwij ryzyko wprost.
2. **Pokrycie zasięgu** — top5 lig + Ekstraklasa + puchary europejskie (rdzeń); MLS, Arabia,
   Turcja, Portugalia (druga kolejność); mundiale, Euro, Copa América, Liga Narodów, komplet meczów
   kadry Polski.
3. **Piłkarz** — imię i nazwisko, **pseudonim, rok urodzenia, narodowość** (te cztery są konieczne
   do rozróżniania na liście autocomplete). Ilu piłkarzy realnie, jak głęboko wstecz.
4. **Przynależność klubowa i transfery** — **warunek konieczny**. Lata, kwoty, wypożyczenia.
   Bez tego padają Wojaże, Kółko i krzyżyk oraz połowa Historii.
5. **Trofea** — **warunek konieczny**. Zarówno klubowe, jak i reprezentacyjne, powiązane z piłkarzem
   i sezonem.
6. **Trenerzy** — kluby i reprezentacje, którymi kierowali; relacja trener↔piłkarz (kategoria
   „jego trenerem był X" w kółku i krzyżyku).
7. **Statystyki liczbowe** (mecze/gole/asysty/czyste konta) — **drugorzędne**, per klub bez podziału
   na sezony. Odnotuj, ale nie odrzucaj kandydata z ich powodu.
8. **Składy wyjściowe historycznych meczów** — potrzebne kategorii „Uzupełnij składy". Spodziewamy
   się, że tego po prostu nie ma; potwierdź lub obal.
9. **Format i wielkość zrzutu** oraz czy da się go **odświeżyć przyrostowo** (przycisk „aktualizuj
   dane", realnie raz na pół roku).

Wynik: rekomendacja jednego źródła (lub kombinacji — np. Wikidata na trofea + coś innego na
transfery) z jawnie wypisanymi lukami. Raport jako asset w `docs/`, linkowany stąd.

## Odpowiedź

Pełny raport: [`docs/research-zrodla-danych-pilkarskich.md`](../../../docs/research-zrodla-danych-pilkarskich.md).

**Rekomendacja: trzy źródła, nie jedno.**

1. **Wikidata (CC0) jako kręgosłup** — jedyny kandydat z pokryciem *całej historii* piłki:
   389 418 piłkarzy (w tym emeryci i legendy), 261 818 z historią klubową, 1 107 626 spelli
   klubowych, z czego 84 % z datą początku, 322 230 z rokiem urodzenia i narodowością.
   Pseudonim bierzemy z etykiety i aliasów (P1449 ma tylko 1 965 wpisów i jest ślepą uliczką).
   Import przez SPARQL cięty na plastry, nie przez pełny dump.
2. **Zrzut Transfermarktu `dcaribou/transfermarkt-datasets` (CC0) jako wzbogacenie** — kwoty
   transferów, wypożyczenia, dokładne daty, statystyki i **składy wyjściowe meczów** (2,8 mln
   wpisów). Ale tylko **sezony 2012–2025** i tylko 66 wypisanych rozgrywek (Ekstraklasa, MLS,
   Arabia, LM/LE/LK, MŚ, Euro, Copa América — są; **Liga Narodów i eliminacje — nie ma**),
   i tylko 37 tys. piłkarzy aktywnych w tym oknie. Legend tam nie ma.
3. **`jfjelstul/worldcup` (CC-BY-SA) jako dokładka** — jedyne źródło **składów wyjściowych
   sprzed 2012**: występy mundialowe per mecz od 1970 roku.

Klucz łączący istnieje i jest gęsty: **206 040 piłkarzy w Wikidacie ma Transfermarkt ID (P2446)**.

**Ryzyko prawne.** Wikidata i zrzut TM są formalnie CC0, ale CC0 na zrzucie nadaje jego autor,
nie Transfermarkt — dane pochodzą ze scrapowania, a unijne prawo *sui generis* do bazy danych
chroni istotną część zawartości. Dla prywatnej gry bez monetyzacji ryzyko jest bliskie zeru;
rośnie skokowo, jeśli publiczna aplikacja zacznie wyglądać jak produkt. Stąd układ ról:
odcięcie Transfermarktu ma zostawić działający, tylko chudszy quiz. `salimt/football-datasets`
(92 tys. zawodników z emerytami, relacje „grali razem") **odrzucone — brak jakiejkolwiek licencji**.

**Trzy ustalenia, które zmieniają dalszy plan:**

- **Trofea nie istnieją nigdzie jako fakt przypięty do piłkarza.** Wylicza się je z przecięcia
  spellu klubowego z sezonem wygranym przez klub (52 254 sezonów ze zwycięzcą w Wikidacie).
  Model musi jawnie odróżniać fakt **źródłowy** od **wyliczanego**, bo wyliczany niesie znany
  fałszywy pozytyw (transfer w styczniu, wypożyczenie w trakcie sezonu).
- **Składy historycznych meczów jednak istnieją** — obalone wyjściowe przypuszczenie. Kluby
  2012+, mundiale 1970+. Kategoria „Uzupełnij składy" jest wykonalna na zawężonym materiale.
- **Relacja trener↔piłkarz nie stoi na danych.** Wikidata: 70 578 stwierdzeń o prowadzeniu
  drużyny, z datami tylko 14 451 (20 %); zrzut TM nie ma trenerów w ogóle. Bez dat przecięcia
  okresów nie policzymy — kategoria „jego trenerem był X" wymaga decyzji w
  [tickecie o kółku i krzyżyku](008-kategoria-kolko-i-krzyzyk.md).

**Pozostałe luki:** komplet meczów kadry Polski nie wychodzi z żadnego kandydata (osobny
[ticket](018-komplet-meczow-kadry-polski.md)); kwoty transferowe tylko dla aktywnych po 2012;
wypożyczenia sprzed 2012 miejscami błędne; statystyki liczbowe tylko 2012+ (i tak drugorzędne).
