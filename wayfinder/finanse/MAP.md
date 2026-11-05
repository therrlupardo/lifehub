# Mapa: finanse — plan analityczny modułu

> Na GitHubie: mapa [#74](https://github.com/therrlupardo/lifehub/issues/74) (`wayfinder:map`, `obszar:finanse`), tickety #75–#90 jako jej sub-issues z zależnościami „blocked by”. Pole `github` w ticketach wskazuje issue. Zmiany stanu trzymamy w obu miejscach.

## Cel (Destination)

Kompletny **plan analityczny modułu Finanse** w lifehubie: model domeny (konta i ich klasy, stany,
transakcje i ich rodzaje, zwroty, przelewy własne, kategorie, opłaty cykliczne), rozstrzygnięty
import wyciągu mBanku, definicje wskaźników, prototyp **kreatora miesiąca** i **dashboardu**, oraz
roadmapa z zakresem **MVP** pociętym na issues implementacyjne. Mapa jest domknięta, gdy nie zostało
nic do zdecydowania i można siadać do kodu.

Produktem tej mapy są **dokumenty i prototypy**, nie produkcyjny kod — tak jak przy
[mapie planu analitycznego lifehuba](../MAP.md) i [mapie quizów](../quizy/MAP.md).

## Notatki

**Czym jest moduł.** Raz w miesiącu Mateusz siada do lifehuba, przechodzi **kreator miesiąca**
(wgranie wyciągu → stany kont → kategoryzacja wydatków → przychody i zwroty → transakcje ręczne →
podsumowanie z notatką), a dashboard pokazuje, ile realnie oszczędza, na co idą pieniądze, jak rośnie
majątek i na ile miesięcy starczy rezerwa. Słownik pojęć: sekcja „Language — finanse” w
[CONTEXT.md](../../CONTEXT.md).

**Ustalenia wejściowe (rozstrzygnięte przy wytyczaniu mapy, nie wracamy bez powodu):**

- **Analiza odpowiada na cztery pytania:** stopa oszczędności, struktura i trend wydatków per
  kategoria, majątek netto w czasie, rezerwa (na ile miesięcy wystarczy).
- **Rezerwa = konta płynne + inwestycyjne, bez emerytalnych.** IKE/IKZE/OIPE liczą się do majątku
  netto, ale wypłata z nich przed terminem to ostateczność, nie rezerwa. Trzy klasy kont: płynne,
  inwestycyjne, emerytalne.
- **Dane: wyciąg CSV z mBanku wgrywany ręcznie** (eKonto) + **stany pozostałych kont wpisywane
  ręcznie** jako jedna liczba na koniec miesiąca + **transakcje ręczne** (głównie wydatki z konta
  firmowego, do ~5 miesięcznie). Jeden spójny kreator, nie rozrzucone formularze.
- **Pojedyncze transakcje, nie sumy** — żeby dało się zmienić kategorię, przegrupować, zrobić
  drill-down.
- **Cztery rodzaje transakcji:** wydatek, przychód, **zwrot** (pomniejsza wydatek, za który ktoś
  oddaje — nie jest przychodem; w MVP opcjonalnie wskazuje **kategorię**, którą pomniejsza, a nie
  konkretny wydatek — powiązanie z wydatkami poza MVP) i **przelew własny**
  (między własnymi kontami, w tym wpłaty na IKE i doładowanie Revoluta — ani wydatek, ani przychód).
- **Wynik inwestycyjny = zmiana stanu konta − wpłaty.**
- **Wypłata zwykle jest w CSV**, w razie czego wpisywana ręcznie. JDG: wydatki z konta firmowego
  to wydatki prywatne. Na wejściu ustalono, że ręczny wydatek „z firmy” liczy się też jako przychód
  „praca (firma)” — ale Mateusz chce podawać także stan konta firmowego, co tę regułę podważa
  (patrz [Konto firmowe w bilansie](tickets/005-konto-firmowe-w-bilansie.md)).
- **Revolut = osobne konto** ze stanem wpisywanym ręcznie; doładowanie to przelew własny.
- **Miesiąc kalendarzowy według daty operacji.** Wypłata należy do miesiąca wpływu.
- **Tylko PLN.** Tylko własne dane użytkownika, `userId` na każdym modelu (ADR 0001).
- **Startujemy bez historii:** inicjalne stany kont + wyciąg z poprzedniego miesiąca.
- **Rejestr kont i kategorii definiuje użytkownik** na ekranie „Konta i kategorie” przy dashboardzie
  (nie w kreatorze): konto — dodanie, zamknięcie przy saldzie 0, stan otwarcia; kategoria — dodanie,
  nowa grupa, archiwizacja. Przegląd prototypu 2026-11-05: kreator wariant B z wyjątkami per pozycja, dashboard A.
- **Kategorie dwupoziomowe** (grupa → kategoria), domyślny zestaw zasiany **migracją**, edycja
  w aplikacji, archiwizacja zamiast usuwania.
- **Kategoryzacja wyłącznie deterministyczna** (reguły uczone z decyzji użytkownika, kategoria
  mBanku jako podpowiedź). **Żadnego LLM w aplikacji.**
- **Podsumowanie** na końcu kreatora (dawniej „uzgodnienie”): Δ majątku netto vs przychody − wydatki + wynik inwestycyjny;
  różnicę („niewyjaśnione”) można zamknąć z notatką.
- **MVP:** kreator miesiąca, kategoryzacja, **opłaty cykliczne** (także roczne i o zmiennej kwocie)
  z **wydatkami stałymi** jako ich podzbiorem, **dashboard**, **limity roczne IKE/IKZE/OIPE**
  (coroczny input), **notatka do miesiąca**.

**Fakty z próbki wyciągu (październik 2026, mBank eKonto, „Lista operacji”):** UTF-8 z BOM, CRLF,
separator `;`, ~25 linii preambuły (okres, rachunki, podsumowanie *Wpływy/Wydatki* — nadaje się do
walidacji importu), potem kolumny `#Data operacji;#Opis operacji;#Rachunek;#Kategoria;#Kwota;`,
kwota w formacie `-1 053,53 PLN`. **Brak identyfikatora transakcji i salda po operacji.** Opis
skleja kontrahenta, typ operacji (`ZAKUP PRZY UŻYCIU KARTY`, `BLIK P2P-WYCHODZĄCY`,
`PRZELEW WEWNĘTRZNY PRZYCHODZĄCY`…) i numer rachunku. mBank nadaje własną kategorię
(„Żywność i chemia domowa”, „Jedzenie poza domem”, „Streaming”, „Bez kategorii”…). Zwroty bywają
1:1 (9,99 za konkretną subskrypcję tego samego dnia) i 1:N (65 zł „platformy streamingowe”).
Przelewy BLIK do znajomych („pizza”, „zaliczka domek”, „escape room”) to wydatki, których kategoria
siedzi tylko w opisie. Plik źródłowy zawiera dane osobowe — **do repo trafiają wyłącznie
zanonimizowane przykłady**.

**Skills, po które sięga każda sesja:** `/grilling` i `/domain-modeling` (słownik w `CONTEXT.md`),
`/prototype` do pytań „jak to ma wyglądać / jak ma się zachowywać”. Konwencje projektu z
`CLAUDE.md` (seed w migracjach, signals, kolory z motywu, ikony z przyjętego zestawu).

**Język:** rozmowa i dokumenty po polsku; nazwy w kodzie i modelu domeny po angielsku.

## Decyzje (Decisions so far)

<!-- jedna linijka na zamknięty ticket: gist + link do ticketu, który trzyma szczegóły -->

- [Eksport historii z mBanku — który format i co niesie](tickets/001-eksport-mbanku.md) — importujemy
  **„Zestawienie operacji” CSV** (data księgowania i **saldo po operacji**, bez kategorii), a „Lista
  operacji” jest fallbackiem i podpowiedzią kategorii. Żaden eksport nie ma ID transakcji, więc
  deduplikacja idzie po kluczu z saldem. Format zmienia się po cichu, dlatego parser mapuje kolumny
  po nazwie. Raport: `docs/research-eksport-mbanku.md` (branch `research/eksport-mbanku`).
- [Limity i zasady IKE, IKZE i OIPE](tickets/002-zasady-kont-emerytalnych.md) — limity 2026: IKE
  i OIPE 28 260 zł, IKZE 11 304 zł (JDG 16 956 zł), liczone jako mnożnik × prognozowane
  wynagrodzenie. OIPE ma **osobny** limit. Każdego typu tylko jedno konto. Wypłata: IKE i OIPE
  od 60 lat, IKZE od 65 lat. Limit liczy się według daty zaksięgowania. Raport:
  `docs/research-ike-ikze-oipe.md` (branch `research/ike-ikze-oipe`).

## Jeszcze niedoprecyzowane (mgła wojny)

- **Tagi wydarzeń** poprzeczne do kategorii („wyjazd X”, „LAN party”) — ile kosztowało wydarzenie.
  Mniej istotne; wraca, gdy model transakcji i kategorii będzie gotowy.
- **Integracja z modułem Celów** — nowe źródła metryk (rezerwa w miesiącach, stopa oszczędności,
  wpłaty na IKE). Poza MVP; kształt zależy od definicji wskaźników i od kontraktu źródeł celów.
- **Import wyciągów z innych źródeł** (CSV Revoluta, konto firmowe, konto oszczędnościowe) — sens
  zależy od tego, ile ręcznej pracy realnie zostaje po kilku miesiącach MVP.
- **Przypomnienie o comiesięcznej sesji** — prawdopodobnie przez istniejący mechanizm powiadomień
  lifehuba; do rozstrzygnięcia po roadmapie.
- **Przekategoryzowanie wstecz** — co się dzieje z historią, gdy zmienia się reguła albo struktura
  kategorii (zamrożone miesiące vs przeliczanie). Wyjdzie przy regułach kategoryzacji i modelu
  miesiąca; może zostać decyzją jednego z tych ticketów albo urosnąć w osobny.
- **Kopia zapasowa i eksport danych finansowych** — wrażliwe dane na Pi; skala zależy od decyzji
  architektonicznych.

## Poza zakresem (Out of scope)

Świadomie wycięte z *tego* wysiłku. Nie wraca, chyba że przerysujemy cel.

- **Budżety per kategoria (plan vs wykonanie)** — odrzucone przy wytyczaniu mapy.
- **Powiązanie zwrotu z konkretnymi wydatkami (1:1, 1:N)** — poza MVP po przeglądzie prototypu:
  roczna opłata + comiesięczne zwroty (Amazon Prime) nie mieszczą się w tym modelu.
- **LLM w aplikacji** (kategoryzacja trudnych przypadków) — świadomie nie teraz; wymagałby wysyłania
  opisów transakcji do zewnętrznego API.
- **Wiele walut i konta walutowe** — tylko PLN; Revolut traktowany jako konto PLN pod wyjazdy.
- **Księgowość firmy** (faktury, VAT, ZUS, PIT) — liczy się tylko to, co dotyczy finansów prywatnych.
- **Wspólne gospodarstwo domowe / dane współdzielone** — przy wielu użytkownikach każdy ma własne,
  niezależne dane.
- **Bezpośrednia integracja z API banku (PSD2 / open banking)** — import to ręcznie wgrany plik.
- **Produkcyjna implementacja modułu.** Cel mapy to plan; kod jest kolejnym wysiłkiem.
