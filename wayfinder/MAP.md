# Mapa: lifehub — plan analityczny

## Cel (Destination)

Kompletny **plan analityczny** aplikacji lifehub: model domeny wszystkich modułów, zamknięty i
uzasadniony wybór technologii, oraz roadmapa z wyznaczonym zakresem MVP. Mapa jest domknięta, gdy nie
zostało nic do zdecydowania i można siadać do kodu.

Produktem tej mapy są **dokumenty**, nie kod. Scaffolding, implementacja i postawienie hostingu to
osobny wysiłek, po zamknięciu mapy.

## Notatki

**Czym jest lifehub.** Osobista aplikacja dla jednego użytkownika (Mateusz), spinająca w jednym
miejscu: rozciąganie ze streakiem, roczne cele, log treningów (przede wszystkim wspinaczkowych),
kalorie/przepisy i planer książek.

**Prawdziwy motor projektu — ustalone przy wytyczaniu mapy.** Argument oszczędnościowy nie broni się:
jedyna płatna subskrypcja to Bend za 50 PLN/rok, świeżo opłacona. Wartością jest **konsolidacja**:
jeden panel i **roczne cele, które realnie widzą dane ze wszystkich modułów** — funkcja, której żadna
płatna apka nie daje. To odwraca hierarchię: punkt 6 z pierwotnego pomysłu (integracja celów z
modułami) nie jest „docelowo", tylko **sercem produktu**. Moduły 1–5 są *źródłami danych* karmiącymi
kręgosłup celów, a nie pięcioma osobnymi apkami.

**Ustalenia wejściowe (nie podlegają ponownej dyskusji bez powodu):**
- **Jeden użytkownik.** Bez multi-tenancy, onboardingu, RODO, sklepów z apkami.
- **PWA, web-first.** Android, iOS ignorujemy. Instalowalna na ekranie głównym.
- **Self-hosting**: Docker Compose na Raspberry Pi / lokalnej maszynie, wystawione tunelem
  (np. Cloudflare Tunnel). Pełny cron do codziennych powiadomień, brak limitów darmowego tieru.
- **Garmin → Strava → lifehub.** Zegarek Garmin i tak wypycha aktywności do Stravy, więc czytamy ze
  Stravy. Bezpośrednia integracja z Garminem jest prawdopodobnie zbędna (do potwierdzenia researchem).
- **Wspinaczka jest ręczna.** Dziś notowana w tabeli Notion jako *histogram przejść per trudność*
  (kolumny 1–9 + „Specjalne" na niewycenione, plus czas, kalorie, notatki). Garmin liczy drogi tylko
  na linie, a Mateusz wspina się głównie na boulderach — automatyzacja tu nie działa.
- **Treść przed kodem.** Wartość Bend/Crimpd i MyFitnessPal leży w bibliotece ćwiczeń i bazie
  produktów, nie w kodzie. Ćwiczenia rozciągające Mateusz opisze sam (z możliwością dodania
  zdjęć/grafik); jedzenie bierzemy z Open Food Facts + własnych przepisów.
- **Kalorie schodzą na dalszy plan** — najsłabiej połączone z celami rocznymi, najdroższe w treści.

**Skills, po które sięga każda sesja:** `/grill-me` i `/grill-with-docs` do modelowania domeny,
`/prototype` do pytań „jak to ma wyglądać / jak ma się zachowywać".

**Język:** rozmowa i dokumenty po polsku; nazwy w kodzie i modelu domeny po angielsku.

## Decyzje (Decisions so far)

<!-- jedna linijka na zamknięty ticket: gist + link do ticketu, który trzyma szczegóły -->

- [Kręgosłup celów — jak roczny cel mierzy postęp z dowolnego modułu](tickets/001-kregoslup-celow.md) —
  wirtualny strumień wkładów (strategie czytają tabele modułów, bez fizycznego logu zdarzeń); dwa
  kształty celu (CUMULATIVE/THRESHOLD); rok kalendarzowy, narastająco, zamrożenie na koniec roku;
  cele ręczne jako pseudo-moduł `manual_entries`; jeden cel = jedno źródło; wszystko liczone na żywo.
- [Model planera książek](tickets/007-model-ksiazek.md) — tylko stany (bez stron); daty na
  `Reading`, nie na książce (re-read = nowy wiersz, DISTINCT bookId w roku); `Book` z językiem
  egzemplarza, tagami i serią; planowanie = przestawialna kolejka priorytetów; strategia
  `books.finished` z paramsami `{language?, tags?, seriesId?}` — kręgosłup przeszedł test bez zmian.
- [Model sesji wspinaczkowej — histogram czy pojedyncze przejścia](tickets/002-model-sesji-wspinaczkowej.md) —
  czysty histogram, droga NIE jest bytem (bez stylów i projektów); „Specjalne" = przejścia z
  `grade: NULL`; skala = goły int 1–9; boulder/lina jednym bytem z polem `discipline`; czas/kcal
  z Garmina jako druga encja z opcjonalnym linkiem; histogram jako wiersze `SessionEntry(grade?,
  count)`, nie kolumny — kręgosłup przeszedł test bez zmian.

## Jeszcze niedoprecyzowane (mgła wojny)

W zakresie, ale zbyt niewyraźne, by to zatykietować. Doprecyzuje się, gdy fronta dojdzie bliżej.

- **Model kaloryczno-przepisowy.** Produkt, posiłek, przepis, dzienne spożycie; propozycje posiłków.
  Świadomie odłożony — kształt zależy od tego, co wyjdzie z researchu Open Food Facts i od tego, czy
  cele roczne w ogóle będą się o kalorie opierać.
- **Treningi nie-wspinaczkowe.** Garmin zbiera też piłkę nożną, bieganie, rower i sporty
  okazjonalne. Jak głęboko je modelować i czy wystarczy je przyjąć „jak leci" ze Stravy — do
  rozstrzygnięcia po researchu Stravy.
- **Kształt UI — dashboard.** Główny panel spinający moduły i cele. Ekran szybkiego wprowadzania
  sesji wygraduował do własnego ticketu prototypowego po rozstrzygnięciu modelu sesji.
- **Import danych historycznych.** Ile historii ze Stravy/Garmina i z Notion ma trafić do systemu.
- **Sprzęt.** Czy Raspberry Pi/serwerek już jest, czy trzeba go kupić i przygotować.

## Poza zakresem (Out of scope)

Świadomie wycięte z *tego* wysiłku. Nie wraca, chyba że przerysujemy cel.

- **Implementacja, scaffolding repo i postawienie hostingu.** Cel mapy to plan; kod jest kolejnym
  wysiłkiem.
- **iOS, sklepy z aplikacjami, wielu użytkowników, sprzedaż na zewnątrz.** Aplikacja jest osobista.
