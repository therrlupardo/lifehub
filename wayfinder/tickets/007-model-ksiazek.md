---
id: 007
title: Model planera książek
type: grilling
status: closed
assignee: mateusz
blocked_by: []
---

## Pytanie

Najmniejszy moduł — w pierwotnym pomyśle „tak naprawdę wystarczyłaby tabela". Warto go rozstrzygnąć
wcześnie właśnie dlatego, że jest mały: jest **najtańszym testem kręgosłupa celów**. Jeśli cel
„przeczytaj 12 książek w roku" nie daje się wyrazić tym samym mechanizmem, co „przebiegnij 500 km",
to znaczy, że kręgosłup jest zły — i lepiej się o tym dowiedzieć na książkach niż na wspinaczce.

Do rozstrzygnięcia:

- **Książka** jako byt: tytuł, autor, liczba stron, ISBN? Czy rozróżniamy *książkę, którą mam* od
  *książki, którą chcę przeczytać* (posiadanie vs kolejka)?
- **Stany**: chcę przeczytać → w trakcie → skończona → porzucona. Czy porzucenie istnieje? Czy można
  czytać kilka naraz?
- **Planowanie**: pierwotny pomysł mówi „rozplanować, kiedy będę je czytać". Czy to twarde daty
  (zaczynam 1 marca), przypisanie do miesiąca/kwartału, czy zwykła kolejka priorytetów?
- **Postęp**: strony? procent? tylko start i koniec? To decyduje, czy cel może brzmieć „przeczytaj
  5000 stron", czy tylko „skończ 12 książek".
- Co karmi cel roczny: **zdarzenie ukończenia** czy przyrost stron?

## Odpowiedź

Rozstrzygnięte grillingiem 2026-07-13. Kręgosłup celów przeszedł swój najtańszy test bez ani jednej
zmiany — moduł wyraża się w istniejącym kontrakcie.

**Tylko stany, zero telemetrii czytania.** Postęp stronicowy odrzucony świadomie („reszta nie ma
znaczenia") — wartość modułu leży w kolejce i historii, nie w logowaniu stron. Gdyby kiedyś zaszła
potrzeba, dochodzi tabela wpisów + nowa strategia `books.pages`; retroaktywność kręgosłupa załatwia
resztę bez migracji.

**Cykl życia:** `UNREAD → READING → FINISHED | ABANDONED`. Porzucenie istnieje (uczciwa historia,
nie karmi celu). Wiele książek naraz — bez limitu. Powrót z FINISHED/ABANDONED możliwy. Fakt
posiadania książki NIE istnieje w modelu (pożyczona, elektroniczna — bez znaczenia); stan spoczynkowy
to po prostu UNREAD.

**Daty żyją na czytaniu, nie na książce.** Dwie tabele: `books` + `readings`. Stan książki jest
pochodną ostatniego czytania. Powód: nadpisywanie `finishedAt` na książce zabierałoby re-readem
książkę zamrożonemu celowi poprzedniego roku. Re-read = nowy wiersz `readings`.

**Re-ready a cel:** jedna książka liczy się do celu danego roku najwyżej raz (DISTINCT bookId);
re-read w kolejnym roku liczy się do nowego roku, stary rok nietknięty.

**Planowanie = kolejka priorytetów**, ręcznie i dowolnie przestawialna. Twarde daty startu i
przypisania do miesięcy odrzucone (gniją / teatr planowania); tempa pilnuje cel roczny z kręgosłupa.

**Encje (nazwy EN):**

```
Book
  id, title, author
  language           język egzemplarza (pl/en/…), nie oryginału
  tags[]             luźne tagi (gatunki itp.)
  note?
  seriesId?          null = książka samodzielna
  seriesIndex?       numer tomu w serii
  queuePosition?     ręczna kolejność „co następne"; null = poza kolejką
  status             POCHODNA z ostatniego czytania:
                     UNREAD | READING | FINISHED | ABANDONED

Series
  id, name           np. „Władca Pierścieni", „Koło Czasu"

Reading
  id, bookId
  startedAt
  endedAt?           null = w trakcie
  outcome?           FINISHED | ABANDONED (wymagane gdy endedAt ustawione)
```

**Strategia dla kręgosłupa:**

```
books.finished (params: { language?, tags?, seriesId? })
  emit(period) → po jednym Contribution(endedAt, 1, bookId)
                 dla czytań z outcome=FINISHED w okresie,
                 DISTINCT bookId w ramach roku
```

Test kontraktu: „12 książek" = `books.finished`/CUMULATIVE/12; „4 po angielsku" = to samo
z `{language: "en"}`; „skończ Koło Czasu" = to samo z `{seriesId}`. Wszystko paramsy, zero nowego
mechanizmu.
