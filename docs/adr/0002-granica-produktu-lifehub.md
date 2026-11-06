# ADR 0002 — Granica produktu: lifehub to moduły osobiste, PSK i quizy to osobne aplikacje w monorepo

- **Status:** Proponowany
- **Data:** 2026-11-05
- **Kontekst realizacyjny:** mapa Finanse (#74), epik PSK (#58), [mapa quizów](../../wayfinder/quizy/MAP.md),
  własna domena i nazwany tunel (#69), multi-user (#28, [ADR 0001](0001-multi-user-krag-zaufany.md))

## Kontekst

lifehub powstał jako **konsolidacja**: jeden panel i roczne cele, które widzą dane ze wszystkich
modułów ([MAP.md](../../wayfinder/MAP.md)). Moduły — wspinaczka, rozciąganie, książki, kalorie, waga,
aktywności — są *źródłami danych* dla kręgosłupa celów, a nie osobnymi apkami.

Od tego czasu w repo pojawiły się trzy nowe obszary:

- **Finanse** (#74–#90) — miesięczny kreator i dashboard; dane jednego użytkownika, najbardziej
  wrażliwe w całym systemie (stany kont, IKE/IKZE, transakcje z wyciągu).
- **PSK** (#58–#66) — panel turniejowy dla ~20 osób, z planowanym publicznym podglądem stołów i
  rankingu (#65).
- **Quizy piłkarskie** — rozgrywka na żywo w jednym pomieszczeniu: publiczna aplikacja dla
  uczestników bez kont, WebSocket/SSE, autocomplete ~50 ms dla całego pokoju, lokalny zrzut
  Wikidaty/Transfermarktu (~390 tys. piłkarzy). Mapa quizów zakłada „dwie aplikacje, jedno monorepo,
  **wspólny backend i bazę**”.

Dziś cały stos to jedno API, jeden scheduler i jedna baza Postgres (`schema=public`) wystawione
jednym tunelem. Napięcie do rozstrzygnięcia: co jest modułem lifehuba, a co osobnym produktem — i
jak bardzo osobne muszą być produkty, które wpuszczają anonimowych użytkowników obok danych
finansowych.

## Decyzja

Kryterium przynależności do lifehuba: **moduł zbiera osobiste dane właściciela i może karmić
kręgosłup celów.** Co go nie spełnia, jest osobną aplikacją.

### 1. Moduły lifehuba (jedna aplikacja: `web` + `api` + `scheduler`)

Wspinaczka, rozciąganie i treningi domowe, książki, kalorie + waga, aktywności, **Finanse**. Wspólny
dashboard, wspólne cele, wspólne auth i reguła własności z ADR 0001.

### 2. Osobne produkty w tym samym monorepo Nx

**PSK** i **quizy** to osobne aplikacje: inni użytkownicy (znajomi, anonimowi uczestnicy), inny
charakter (wydarzenie na żywo, realtime), inne dane, brak wkładu do celów. Każda dostaje własne
deployowalne aplikacje w `apps/` (np. `psk-web`/`psk-api`, `quiz-host`/`quiz-player`/`quiz-api`) i
własny obraz w GHCR.

Kreator quizów może być dostępny za logowaniem lifehuba, ale zapisuje treść przez **API quizów**, nie
przez tabele w bazie lifehuba.

### 3. Izolacja danych — twarda granica

- Każdy produkt ma **osobny schemat Postgresa i osobną rolę bazy**; rola aplikacji publicznej nie ma
  żadnych uprawnień do schematu lifehuba. Jedna instancja Postgresa na Pi jest w porządku — granicą
  jest rola, nie maszyna.
- Każdy produkt ma osobny schemat Prisma i osobny strumień migracji.
- **Żadna aplikacja z publicznymi (nieuwierzytelnionymi) endpointami nie dzieli procesu API z
  lifehubem.** Błąd w guardzie quizów nie może dać dostępu do finansów.

### 4. Co współdzielimy

Biblioteki w `libs/`: UI shell, motyw i ikony, utilsy, pipeline CI → GHCR → Pi, docelowo auth (gdy
przyjdzie #28). Współdzielenie kodu tak, współdzielenie danych i procesu — nie.

## Konsekwencje

**Pozytywne**

- Granica „karmi cele czy nie” rozstrzyga każdy przyszły pomysł bez nowej dyskusji.
- Publiczna powierzchnia ataku (quizy, publiczny podgląd PSK) jest fizycznie odcięta od danych
  osobistych — kluczowe, zanim Finanse trafią na produkcję.
- Zrzut piłkarski (setki tysięcy wierszy, import raz na pół roku) nie obciąża migracji, backupu ani
  czasu startu lifehuba.
- Produkty można deployować, restartować i porzucać niezależnie.

**Negatywne / do zaakceptowania**

- Więcej obrazów, kontenerów i konfiguracji w `docker-compose.yml`; więcej pamięci na Pi.
- Wspólne logowanie między produktami wymaga osobnej decyzji (współdzielony JWT lub osobne sesje) —
  do rozstrzygnięcia przy #28 albo przy pierwszym produkcie, który go potrzebuje.
- Mapa quizów zakłada wspólny backend i bazę — to ustalenie wejściowe trzeba zaktualizować.
- Tunel musi routować wiele hostów; w praktyce wymaga to #69 (własna domena, nazwany tunel) przed
  uruchomieniem drugiego produktu.

## Alternatywy odrzucone

- **Jedna duża aplikacja ze wszystkim jako modułami:** publiczne endpointy w tym samym procesie i
  bazie co finanse; moduły niekarmiące celów rozmywają produkt i nawigację.
- **Osobne repozytoria per produkt:** traci się tanie współdzielenie UI, auth i pipeline’u, które Nx
  daje za darmo; dla jednego autora to czysty koszt utrzymania.
- **Wspólny backend i baza, izolacja tylko guardami** (obecne założenie mapy quizów): bezpieczeństwo
  finansów zależałoby od braku błędu w każdym publicznym handlerze.
- **Finanse jako osobna aplikacja:** to osobiste dane jednego użytkownika i naturalne źródło celów
  (np. stopa oszczędności) — wyjęcie ich z lifehuba łamie konsolidację, nie dając zysku w izolacji.
