# Mapa: quizy piłkarskie — plan analityczny modułu

> **Pierwszy etap:** [Mapa: Quiz na ekranie — pytania z bazy na quiz.therr.dev](https://github.com/therrlupardo/lifehub/issues/141)
> (2026-12-03) — tylko ekran prowadzącego na TV, pytania w bazie, bez trybu live. Ta mapa zostaje
> dalszą wizją.

## Cel (Destination)

Kompletny **plan analityczny modułu quizów piłkarskich**: model domeny (biblioteka pytań, quiz,
rozgrywka na żywo, uczestnik), rozstrzygnięte i zweryfikowane źródło danych piłkarskich, kontrakt
typu pytania wraz z rozpisanymi kategoriami, kształt kreatora i odtwarzacza, oraz roadmapa
z zakresem **pierwszej grywalnej wersji**. Mapa jest domknięta, gdy nie zostało nic do zdecydowania
i można siadać do kodu.

Produktem tej mapy są **dokumenty i prototypy**, nie produkcyjny kod — tak samo jak przy
[mapie planu analitycznego lifehuba](../MAP.md).

## Notatki

**Czym jest moduł.** Narzędzie do prowadzenia quizów piłkarskich dla znajomych: budowanie biblioteki
pytań opartej o bazę piłkarzy, a potem prowadzenie rozgrywki **na żywo, w jednym pomieszczeniu** —
host wyświetla treść na dużym ekranie, uczestnicy odpowiadają z telefonów po dołączeniu kodem/QR.

**Ustalenia wejściowe (rozstrzygnięte przy wytyczaniu mapy, nie wracamy bez powodu):**

- **Quizy to osobny produkt w monorepo Nx, nie moduł lifehuba** ([ADR 0002](../../docs/adr/0002-granica-produktu-lifehub.md)).
  Kreator quizów jest dostępny za logowaniem lifehuba (tylko Mateusz), ale zapisuje treść przez
  **API quizów**. Gra to **osobna, publiczna aplikacja**. Quizy mają **własne API, własny schemat
  Postgresa i własną rolę bazy** bez dostępu do danych lifehuba — publiczne endpointy nie dzielą
  procesu ani danych z modułami osobistymi (zrewidowane 2026-11-05; wcześniej: wspólny backend i
  baza). Auth współdzielone dopiero wtedy, gdy lifehub dostanie logowanie dla wielu użytkowników —
  i dopiero wtedy wracają konta uczestników, drużyny z przypiętymi kontami oraz rankingi.
- **Dane muszą być lokalne (Postgres), nie za żywym API.** Dwa niezależne powody: autocomplete
  nazwisk musi odpowiadać w ~50 ms dla całego pokoju naraz, a weryfikacja warunków to zapytanie
  **po relacjach** (*„kto grał w Milanie ORAZ w Realu ORAZ zdobył LM"*), którego żadne publiczne API
  nie oferuje. Research szuka więc **zrzutu do zaimportowania**, nie endpointu.
- **Zasięg danych:** rdzeń to top5 lig + Ekstraklasa + puchary europejskie; druga kolejność MLS,
  Arabia, Turcja, Portugalia; rozgrywki międzynarodowe (mundiale, Euro, Copa América, Liga Narodów,
  komplet meczów kadry Polski). Docelowo baza pełna. **Transfery i przynależność klubowa —
  konieczne. Trofea — konieczne. Statystyki liczbowe (mecze/gole/asysty/czyste konta) —
  drugorzędne**, i to per klub, bez podziału na sezony.
- **Aktualizacja danych na żądanie** — przycisk „aktualizuj dane" dla admina, realnie raz na pół roku.
- **Odpowiedź wskazująca osobę to zawsze `playerId` z autocomplete**, nigdy wolny tekst. To wycina
  literówki, diakrytyki, aliasy i problem trzech Ronaldów. Lista to pełna baza filtrowana po frazie
  (~20 pozycji), a nie predefiniowana pula. Podpowiadanie **nie psuje zabawy** — ogranicza błędy.
- **Piłkarz na liście musi być rozróżnialny:** imię i nazwisko, pseudonim, rok urodzenia, narodowość.
- **Poprawna odpowiedź / warunek ustalane przy układaniu pytania.**
- **Host ma władzę nad rozgrywką:** widzi uczestników i ich odpowiedzi, może ręcznie nadpisać werdykt
  i punktację.
- **Dwa ekrany:** duży ekran hosta niesie treść pytania, telefon uczestnika jest kontrolerem
  odpowiedzi. Komunikacja live (WebSocket/SSE).
- **Dwa tryby tury:** równoległy (czekamy aż wszyscy odpowiedzą) i naprzemienny (kolejka, np. wybór
  pola w kółku i krzyżyku). W obu do rozważenia limit czasu.
- **Uczestnik = jedno urządzenie.** Pojedynczy gracz i drużyna to w modelu ten sam byt (drużyna po
  prostu wprowadza dane z jednego urządzenia). Bez kont — uczestnik żyje w obrębie rozgrywki.
- **Pytanie żyje w bibliotece**, quizy je referencują; edycja treści lub puli odpowiedzi propaguje
  się do wszystkich quizów. Wyniki rozgrywek zostają nietknięte.
- **Punktacja zaszyta w typie pytania (kod)**, nie w konfigurowalnym silniku reguł. Furtka: waga
  pojedynczego pola ustawiana przy tworzeniu pytania (trudniejsze pole = więcej punktów).
- **Kolejność kategorii pytań:** Pytanie quizowe → Kółko i krzyżyk → Historia → Wojaże → Wymień
  piłkarzy → Herby/Stadiony/Koszulki → Uzupełnij składy. Pierwsze jest najtańszym pełnym przebiegiem
  systemu (pionowy plaster), drugie jest flagowym formatem i najostrzejszym testem rdzenia.
- **Kontrakt typu pytania to cztery rzeczy naraz:** widok hosta, widok uczestnika, kształt
  przyjmowanej odpowiedzi, reguła punktacji. Każdy ticket kategorii rozstrzyga wszystkie cztery.

**Skills, po które sięga każda sesja:** `/grill-me` i `/grill-with-docs` do modelowania domeny,
`/prototype` do pytań „jak to ma wyglądać / jak ma się zachowywać".

**Język:** rozmowa i dokumenty po polsku; nazwy w kodzie i modelu domeny po angielsku.

## Decyzje (Decisions so far)

<!-- jedna linijka na zamknięty ticket: gist + link do ticketu, który trzyma szczegóły -->

- [Źródło danych piłkarskich — który zrzut da się zaimportować i co realnie
  niesie](tickets/001-zrodlo-danych-pilkarskich.md) — trzy źródła, nie jedno: **Wikidata (CC0)
  jako kręgosłup** (389 tys. piłkarzy, cała historia), **zrzut Transfermarktu `dcaribou` (CC0)
  jako wzbogacenie** (kwoty, wypożyczenia, statystyki, składy meczów — ale tylko 2012–2025),
  **`jfjelstul/worldcup` na składy mundialowe od 1970**; łączone po Transfermarkt ID (P2446,
  206 tys. dopasowań). Trofea nigdzie nie są faktem na piłkarzu — trzeba je **wyliczać**;
  składy historycznych meczów **jednak są** (2012+ kluby, 1970+ mundiale); relacja
  **trener↔piłkarz nie stoi na danych**.
  [Raport](../../docs/research-zrodla-danych-pilkarskich.md)

## Jeszcze niedoprecyzowane (mgła wojny)

- **Wizualizacje kategorii spoza pierwszej dwójki.** Każda kategoria dostanie własny ticket, ale to,
  czy któraś zasługuje na osobny prototyp UI (poza generycznym odtwarzaczem), rozstrzygnie się przy
  jej modelowaniu.
- **Kształt biblioteki pytań przy dużej liczbie wpisów.** Filtrowanie, tagi, wyszukiwanie, oznaczanie
  „to pytanie było już zagrane z tą grupą". Substrat powstanie przy modelu rdzenia; kształt UI —
  później, gdy będzie wiadomo, ile pytań realnie powstaje.
- **Odporność rozgrywki na awarie.** Rozłączenie telefonu w środku pytania, odświeżenie strony,
  padnięcie hosta, wejście spóźnialskiego. Wyjdzie z ticketu o trybie live, ale skala problemu
  zależy od wybranego transportu.
- **Hosting publicznej aplikacji.** Lifehub siedzi za Cloudflare Tunnel na Pi. Publiczna gra ma inne
  wymagania (ruch z zewnątrz, potencjalnie kilkanaście równoległych połączeń WebSocket). Czy siada
  obok, czy gdzie indziej — do rozstrzygnięcia razem z architekturą aplikacji.
- **Eksport i archiwum rozgrywek.** Wyniki są na razie efemeryczne. Czy i w jakiej formie warto je
  zachować, wyjdzie dopiero, gdy zagracie kilka razy.
- **Warstwa ręcznych poprawek w bazie piłkarskiej.** Skoro trofea są wyliczane (a nie źródłowe),
  dane trenerskie dziurawe, a wypożyczenia sprzed 2012 miejscami błędne — prędzej czy później
  trafi się pytanie, w którym baza kłamie. Czy potrzebna jest warstwa nadpisań przeżywająca
  re-import, czy wystarczy władza hosta nad werdyktem w trakcie gry, wyjdzie dopiero po pierwszym
  imporcie i pierwszych ułożonych pytaniach.
- **Trudność pytania jako miara.** Solver policzy, ile jest rozwiązań; czy z tego da się zrobić
  użyteczną miarę trudności (i czy w ogóle warto), zobaczymy po pierwszych partiach.

## Poza zakresem (Out of scope)

Świadomie wycięte z *tego* wysiłku. Nie wraca, chyba że przerysujemy cel.

- **Generator plansz — system sam dobiera kategorie i układa wieczór.** Pierwotne „docelowo" z
  wejścia. Wymaga miary trudności i modelu „ciekawości" pytania, których nie da się nastroić bez
  zagranych partii. **Solver** (walidacja i liczenie rozwiązań planszy) zostaje w zakresie jako
  osobny ticket — generator nie.
- **Konta uczestników, trwała tożsamość, turnieje i ligi.** Wracają razem z logowaniem dla wielu
  użytkowników w lifehubie — jako osobny wysiłek.
- **Drużyny jako byt z przypiętymi kontami.** Na razie drużyna = jedno urządzenie = jeden uczestnik.
- **Rundy jako byt.** Quiz to płaska lista pytań. „Nice to have" na później, jeśli wieczory urosną.
- **Tryb w pełni zdalny (bez wspólnego ekranu).** Plansze projektujemy pod duży ekran; mały układ
  dokłada się później do istniejącego dużego, a nie odwrotnie.
- **Produkcyjna implementacja modułu.** Cel mapy to plan; kod jest kolejnym wysiłkiem.
