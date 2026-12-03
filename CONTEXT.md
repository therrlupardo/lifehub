# CONTEXT — lifehub

Dokument kontekstu projektu: reguły i decyzje, które muszą przetrwać między sesjami.

## Quality gate — przed każdym oddaniem kodu

Przed **każdym** oddaniem kodu (commit na oddawany branch, push, utworzenie/aktualizacja PR, przekazanie pracy dalej) należy lokalnie przepuścić **cały** quality gate z CI/CD i **bez jego przejścia nigdy nie oddawać kodu dalej**. Gate musi przejść na **całym projekcie** (`--all`), nie tylko na `affected`.

Kolejno:

1. `pnpm nx run-many -t lint test build typecheck --all`
2. `pnpm nx format:check --all` — jeśli zgłasza pliki: `pnpm nx format:write`, a potem ponownie `pnpm nx format:check --all`

Wszystko musi być zielone. Źródło prawdy to `.github/workflows/ci.yml` (job `quality-gate`) — jeśli gate w CI się zmieni, ta lista idzie za nim.

## Language — wspinaczka

### Sesja i tryby

**Sesja**:
Jeden wpis treningu lub startu, tworzony **po** wydarzeniu (data z realną godziną, nigdy wyzerowaną).

**Tryb**:
Rodzaj sesji wybierany w kroku 1. **Trening** (format `HISTOGRAM`, liczniki przejść per stopień skali) albo **Zawody** (format `COMPETITION`, wynik per droga).
_Avoid_: typ sesji.

**Format** (zawodów):
Konfiguracja sesji zawodów generująca listę dróg: liczba zon na drodze (1–2), czy liczymy flashe, liczba dróg (`positionCount`).

**Trening łączony**:
Sesja w trybie **Trening** obejmująca boulder i linę naraz (#67). W kroku 1 dyscyplina ma trzy opcje: Boulder / Lina / Boulder + lina; w trybie **Zawody** opcji łączonej nie ma. Czas, kcal i notatka są wspólne dla całej sesji, histogram i szczyt są osobno dla każdej dyscypliny.

**Blok** (dyscypliny):
Część sesji treningowej z jedną dyscypliną: dyscyplina, skala i histogram przejść (`SessionBlock` z wpisami `SessionEntry`). Sesja ma 1 blok albo 2 (trening łączony, boulder pierwszy). Sesja zawodów nie ma bloków, a jej dyscyplina siedzi na sesji.
_Avoid_: część, segment.

**Reguły celów dla treningu łączonego**:
`climbing.sessions` z filtrem `discipline` liczy sesję łączoną do **obu** filtrów, a bez filtra raz. `climbing.ascents` liczy przejścia według dyscypliny **bloku**, nie sesji. `climbing.maxGrade` czyta bloki ocenione na danej skali.

### Zawody

**Droga**:
Pojedynczy boulder w sesji zawodów — byt, który się laznie. W UI mówimy „drogi".
_Avoid_: problem, pozycja (to numer, nie byt).

**Pozycja**:
Numer porządkowy drogi (1..N); atrybut drogi, pole `position`. Nie mylić z Drogą (bytem).

**Poziom**:
Jeden osiągnięty szczebel Drabinki dla danej drogi (0 = nic). Wynik drogi to **poziom**, nie zestaw niezależnych checkboxów — dane w bazie są zawsze spójne z Drabinką.

**Drabinka**:
Uporządkowany, zależny ciąg szczebli wyniku: `nic < zona [< zona 2] < top [< flash]` (skład zależny od Formatu, bo zona 2 i flash są opcjonalne). Zona 2 zawiera zonę 1, top zawiera zony, flash zawiera top — dlatego wynik to jeden poziom, a kaskada jest egzekwowana w UI (stan niespójny, np. top bez zon, jest niewyrażalny).

**Szczebel**:
Jeden stopień Drabinki (Zona, Zona 2, Top, Flash).

**Top**:
Ukończenie drogi. Top liczy się do `climbing.ascents` (przejść) bez stopnia trudności.

## Language — Poker Starej Kuncera (PSK)

Panel admina do prowadzenia mini-turniejów PSK (~20 osób). Aplikacja nie symuluje rozdań — zbiera wyniki stołów i liczy ranking.

### Uczestnicy

**Gracz**:
Osoba ze stałego rejestru, wybierana do kolejnych turniejów (autocomplete). Istnieje niezależnie od turnieju.
_Avoid_: zawodnik, uczestnik.

**Dummy**:
Sztuczny gracz dopełniający stoły do rozmiaru stołu. Zawsze zajmuje ostatnie miejsca przy stole i nie dostaje punktów. Nie występuje w rankingu, a przy rozsadzaniu rankingowym trafia na sam koniec listy. Zajmuje też miejsce gracza, który się wycofał. Pojęcie robocze modelu: w UI i komunikatach się nie pojawia, gracz widzi po prostu mniej osób przy stole.
_Avoid_: bot, pusty slot (w modelu); „Dummy” (w UI).

### Struktura turnieju

**Wycofanie**:
Rezygnacja gracza w trakcie turnieju. W bieżącym rozdaniu oznacza odpadnięcie w tym momencie, z punktami za zajęte miejsce. Od następnego rozsadzenia jego miejsce zajmuje Dummy. Wycofany gracz zostaje w rankingu z punktami z chwili wycofania.

**Turniej**:
Jedno spotkanie złożone z N rund pozycjonujących i M rund rankingowych (domyślnie 3 + 5), rozgrywane przy stałej liczbie stołów wybranej przez admina. Wyniki rundy można poprawiać do momentu rozsadzenia następnej. Po ostatniej rundzie admin zamyka turniej, co zamraża ranking.

**Runda pozycjonująca**:
Runda, w której gracze są losowani do stołów (czysty los). Bonus za stół wynosi 0. Dummy są rozkładane tak, żeby było ich jak najmniej przy jednym stole (docelowo najwyżej jeden).

**Runda rankingowa**:
Runda, w której stoły są układane blokami według bieżącego rankingu: najlepsi gracze (tylu, ile miejsc ma stół) trafiają do najsilniejszego stołu. Dummy może się kumulować przy najsłabszym stole.

**Rozmiar stołu**:
Liczba miejsc przy stole, ⌈gracze / stoły⌉, od 2 do 6. Ustalany przy pierwszym losowaniu i stały do końca turnieju (braki dopełnia Dummy).

**Stół**:
Miejsce jednego rozdania w rundzie; wszystkie stoły w turnieju mają ten sam rozmiar. W rundzie rankingowej ma rangę od najsłabszego (1) do najsilniejszego (k).

**Rozdanie**:
Pełna gra przy jednym stole w jednej rundzie. Jej wynikiem jest kolejność odpadania.

### Punktacja

**Miejsce**:
Pozycja gracza w rozdaniu odwrotna do kolejności odpadania (1. miejsce = ostatni w grze).

**Punkty za miejsce**:
Miejsce p przy stole rozmiaru s daje 10·(s−p+1): pierwszy odpadnięty dostaje 10, a zwycięzca 10·s (50 przy 5 osobach, 60 przy 6). Dummy zajmują ostatnie miejsca bez punktów, więc przy stole 5-osobowym z 3 graczami i 2 Dummy gracze dostają 50/40/30.

**Bonus za stół**:
Punkty dla każdego gracza przy stole w rundzie rankingowej, równe randze stołu (+1 najsłabszy … +k najsilniejszy).

**Tiebreak**:
Przy remisie punktów decyduje kolejno liczba 1., 2., … (s−1). miejsc. Pełny remis na koniec turnieju zostaje remisem, a przy rozsadzaniu w trakcie rozstrzyga go losowanie.

**Mat**:
Trafione „zmatowanie" w rozdaniu (deklaracja poprzednika okazała się najwyższym układem na stole). Admin zapisuje liczbę trafionych matów gracza w każdej rundzie. Suma w turnieju wyłania nagrodę bonusową.

## Language — cele

**Cel roczny**:
Zobowiązanie na jeden rok kalendarzowy, liczone na żywo z wkładów. Jego tożsamość to **źródło + rok**: zmiana któregokolwiek oznacza nowy cel, nie edycję.
_Avoid_: cel (bez kontekstu roku), target.

**Źródło wkładu**:
Moduł, z którego cel czerpie wkłady (np. sesje wspinaczkowe, przejścia, maks. stopień albo źródło ręczne). Jeden cel ma dokładnie jedno źródło. Źródło ręczne nazywa się w UI **Inne cele**: służy celom, których żaden moduł jeszcze nie liczy.
_Avoid_: metryka, strategia.

**Wkład**:
Pojedyncza datowana wartość, którą źródło dokłada do celu. **Automatyczny**, gdy wynika z sesji modułu, albo **ręczny**, gdy pochodzi z wpisu ręcznego.

**Wpis ręczny**:
Wkład dopisany ręcznie do celu o źródle ręcznym. Wisi na konkretnym celu i musi mieć datę z roku tego celu.
_Avoid_: ManualEntry (w rozmowie), korekta.

**Kształt celu**:
**Suma w roku** (wkłady się sumują) albo **najlepszy wynik** (liczy się jeden najlepszy wkład). Wynika ze źródła; swobodny wybór daje tylko źródło ręczne.
_Avoid_: CUMULATIVE/THRESHOLD (w UI). Cel nie ma „tempa” ani „planu na dziś”: postęp nie musi być liniowy.

**Zamrożenie**:
Stan celu po zakończeniu okna uzupełnień jego roku: cel jest trwale tylko do odczytu (bez edycji, wpisów i usuwania), wynik zostaje w historii. Nie ma automatycznego przeniesienia na nowy rok.

**Okno uzupełnień**:
Czas od 1 do 31 stycznia (czas polski) po roku celu, w którym wolno jeszcze dodawać, poprawiać i usuwać wpisy ręczne z tamtego roku oraz usunąć cel. Definicja celu jest już zablokowana.
_Avoid_: okres karencji, okno domknięcia.

## Language — finanse

Moduł do comiesięcznego zbierania danych o własnych finansach i ich analizy. Każdy użytkownik ma wyłącznie własne, niezależne dane. Jedyną walutą jest PLN.

### Konta i majątek

**Konto**:
Miejsce, w którym leżą pieniądze użytkownika: rachunek bankowy, konto oszczędnościowe, Revolut, rachunek maklerski, IKE/IKZE/OIPE. Ma jedną **klasę**.
_Avoid_: rachunek (w UI), portfel.

**Klasa konta**:
**Płynne** (zwykłe, oszczędnościowe, Revolut), **inwestycyjne** (rachunek maklerski, obligacje — poza kontami emerytalnymi) albo **emerytalne** (IKE, IKZE, OIPE).

**Stan konta**:
Kwota na koncie na koniec miesiąca, podawana ręcznie w kreatorze miesiąca.
_Avoid_: saldo (w UI).

**Majątek netto**:
Suma stanów wszystkich kont na koniec miesiąca.

**Rezerwa**:
Suma stanów kont płynnych i inwestycyjnych, czyli bez emerytalnych. Wypłata z konta emerytalnego przed terminem to ostateczność, a nie rezerwa.
_Avoid_: poduszka finansowa, fundusz awaryjny.

**Wpłata**:
Przelew własny na konto inwestycyjne lub emerytalne.

**Wynik inwestycyjny**:
Zmiana stanu konta w miesiącu pomniejszona o wpłaty, czyli ile konto urosło (lub straciło) samo.

### Ruchy

**Transakcja**:
Pojedynczy ruch pieniędzy z datą, kwotą, opisem i rodzajem. Pochodzi z importu wyciągu albo jest dodana ręcznie (np. wydatek z konta firmowego).
_Avoid_: operacja (to słowo z wyciągu banku), wpis.

**Rodzaj transakcji**:
**Wydatek**, **przychód**, **zwrot** albo **przelew własny**.

**Zwrot**:
Wpływ od innej osoby za wspólny wydatek. Nie jest przychodem: pomniejsza wydatki — w kategorii, którą wskazuje, albo tylko ich sumę. Nie jest powiązany z konkretnym wydatkiem.
_Avoid_: rozliczenie, przychód z rozliczenia.

**Przelew własny**:
Przeniesienie pieniędzy między kontami użytkownika (w tym doładowanie Revoluta i wpłata na IKE). Nie jest ani wydatkiem, ani przychodem.
_Avoid_: inwestycja (jako kategoria wydatku), przelew wewnętrzny.

**Kategoria**:
Druga warstwa podziału wydatków i przychodów, należąca do jednej **grupy** (np. grupa Jedzenie → kategoria „sklep”). Kategorii się nie usuwa, tylko archiwizuje.

**Opłata cykliczna**:
Wydatek powtarzający się w stałym rytmie (co miesiąc, co rok…), także o zmiennej kwocie (czynsz, energia).
_Avoid_: subskrypcja (to tylko jeden jej rodzaj).

**Wydatek stały**:
Opłata cykliczna, bez której nie da się żyć (czynsz, media, internet). Ich suma to **koszt życia minimum**.

### Miesiąc

**Kreator miesiąca**:
Comiesięczna sesja wprowadzania danych za miesiąc kalendarzowy: wyciąg, stany kont, kategoryzacja wydatków, przychody i zwroty, transakcje ręczne, podsumowanie z notatką.
_Avoid_: import (to tylko jeden jego krok).

**Podsumowanie**:
Ostatni krok kreatora miesiąca, który sprawdza, czy zmiana majątku netto równa się przychodom minus wydatkom plus wynikom inwestycyjnym. Różnica to kwota **niewyjaśniona** (sam rachunek to _uzgodnienie_).

**Stopa oszczędności**:
(przychody − wydatki) / przychody w danym miesiącu. Przelewy własne nie są wydatkiem, więc wpłaty na IKE jej nie obniżają.

## Relationships

- Jedna **Sesja** w trybie **Zawody** ma jeden **Format** i N **Dróg** (`positionCount`).
- Każda **Droga** ma jedną **Pozycję** (numer) i jeden **Poziom** na **Drabince**.
- Jedna **Sesja** w trybie **Trening** ma 1–2 **Bloki**, najwyżej jeden na dyscyplinę.
- **Poziom** wylicza się jednoznacznie na `CompetitionEntry(position, zonesReached, top, flash)` — i odwrotnie.

## Example dialogue

> **Dev:** „Zawodnik zrobił zonę 2 na drodze 5, ale nie topa — jak to zapisujemy?"
> **Domain expert:** „Wynik drogi 5 to **poziom** «zona 2» na **Drabince**. Z niego wyliczasz `zonesReached: 2, top: false, flash: false`. Nie ma osobnego checkboxa — poziom pilnuje, że top bez zon jest niewyrażalny."

## Language — Plan dnia i przypomnienia

Moduł dziennej listy rzeczy do zrobienia z porannym i wieczornym powiadomieniem. Plan dnia nie karmi celów rocznych.

**Plan dnia**:
Lista Zadań na jeden konkretny dzień kalendarzowy (czas polski).
_Avoid_: todolista, lista todo (poza rozmową).

**Ułożony plan**:
Plan dnia, który użytkownik zatwierdził w Wieczornym planowaniu. Plan, w którym są Zadania, ale nie został zatwierdzony, nie jest ułożony.

**Zadanie**:
Jedna pozycja Planu dnia, która ma stan: do zrobienia, zrobione albo pominięte. Jest jednorazowe albo jest wystąpieniem Zadania cyklicznego.
_Avoid_: todo, task, cel (to cel roczny).

**Zadanie cykliczne**:
Szablon z rytmem, z którego w każdym pasującym dniu powstaje Zadanie w Planie dnia. Zmiana wystąpienia (odhaczenie, pominięcie) nie zmienia szablonu.

**Pominięte** (Zadanie):
Zadanie, którego nie zrobiono w jego dniu: odpuszczone świadomie albo niewykonane do końca dnia. Nigdy nie przechodzi samo na kolejny dzień.

**Nadrobienie**:
Podpowiedź w Wieczornym planowaniu, żeby dodać do planu na jutro kopię jednorazowego Zadania pominiętego w ostatnim Ułożonym planie (w dniu planowania także niezrobionego dzisiaj). Oryginał zostaje pominięty. Odrzucona albo przyjęta nie wraca. Zadania cykliczne nie są nadrabiane.

**Rytm**:
Reguła, w które dni coś wypada: codziennie, wybrane dni tygodnia albo wybrane dni miesiąca (także ostatni; dzień, którego miesiąc nie ma, wypada w jego ostatni dzień). Wspólna dla Zadań cyklicznych i Przypomnień.

**Przypomnienie**:
Budzik: powiadomienie wysyłane o ustalonej porze według rytmu, bez stanu „zrobione”. Nie jest Zadaniem i nie wpływa na streak ani cele. Może dotyczyć rutyny treningowej, Planu dnia albo być własnym Przypomnieniem użytkownika (np. „raz w miesiącu wpisz finanse”).
_Avoid_: alert, notyfikacja.

**Odwołanie** (Zadania):
Powiązanie Zadania z obiektem innego modułu (np. rutyną treningową), który rozstrzyga, czy Zadanie zostało zrobione tego dnia i dokąd prowadzi jego kliknięcie.

**Poranny przegląd**:
Przypomnienie z tym, co jest w Planie dnia na dziś; nie przychodzi, gdy na dziś nic nie ma.

**Wieczorne planowanie**:
Wieczorne Przypomnienie i przepływ, w którym użytkownik układa Plan dnia na jutro; nie przychodzi, gdy plan na jutro jest już Ułożony.

## Language — quiz

Quiz piłkarski wyświetlany przez prowadzącego na dużym ekranie (`quiz.therr.dev/<slug>`). Uczestnicy odpowiadają na kartkach; aplikacja tylko pokazuje pytania i odpowiedzi.

**Bank pytań**:
Wszystkie pytania, niezależnie od quizów. Pytanie żyje w banku, a quiz tylko je wskazuje; poprawkę pytania widać w każdym quizie, który go używa.
_Avoid_: biblioteka, pula.

**Pytanie**:
Jedna zagadka z banku: treść (**polecenie**), **typ**, **dane typu** (w tym poprawna odpowiedź), etykieta punktacji, liczba punktów, trudność, data aktualności i notatki dla prowadzącego. Nie ma kategorii ani statusu: w banku jest tylko to, co zatwierdzone.

**Typ pytania**:
Format pytania (np. Kim jestem, Wojaże, Uzupełnij składy). Wyznacza kształt danych typu oraz to, jak wyglądają slajd pytania i slajd odpowiedzi.
_Avoid_: kategoria (to co innego i na razie nie istnieje), rodzaj.

**Pytanie otwarte**:
Typ pytania, w którym odpowiedź trzeba napisać samemu: liczbę, nazwisko, klub albo kilka takich części naraz (np. „kto i ile goli?”). Na slajdzie podpisane po prostu „Pytanie”.
_Avoid_: liczba (dawna nazwa typu, za wąska).

**Dane typu**:
Treść pytania właściwa dla jego typu: opcje w ABC, etapy kariery w Wojażach, składy z zakrytymi zawodnikami, tabela w Statystykach. Zawsze zawierają poprawną odpowiedź.

**Etap kariery** (Wojaże):
Klub, w którym zawodnik grał, z rokiem przejścia, opcjonalną kwotą transferu (tekst do wyświetlenia, np. „wolny transfer”) i znacznikiem wypożyczenia.

**Quiz**:
Konkretny wieczór z pytaniami: slug w adresie, tytuł, opcjonalna data i nadtytuł. Ułożony z pytań banku w sekcjach.
_Avoid_: edycja (w rozmowie bywa synonimem, w modelu jest tylko quiz), gra, rozgrywka.

**Sekcja**:
Nazwana grupa pytań w quizie (np. „Premier League”), grana w całości: najpierw slajdy pytań, potem slajdy odpowiedzi. Nie jest osobnym bytem — to nazwa i numer na powiązaniu quizu z pytaniem. Sekcje gramy po kolei.
_Avoid_: runda, kategoria.

**Slajd pytania** / **Slajd odpowiedzi**:
Dwa stany każdego pytania na ekranie. Slajd odpowiedzi to ten sam materiał z **odsłonięciem** — typ sam decyduje, co odsłania (poprawna opcja, zakryci zawodnicy, nazwisko).

**Etykieta punktacji**:
Tekst pokazywany nad pytaniem (np. „1 pkt za każde 2 nazwiska”). Aplikacja niczego nie liczy — punkty liczy prowadzący z kartek.
