# Biblioteka rozciągania z Free Exercise DB (#17)

Seed biblioteki ćwiczeń z [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) —
public domain ([Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE)), więc
atrybucja nie jest wymagana; źródło i commit są i tak zapisane w nagłówku migracji.

| Plik                     | Rola                                                                       |
| ------------------------ | -------------------------------------------------------------------------- |
| `mapping.mjs`            | Reguły: co bierzemy, co pomijamy, jak mapujemy na `Exercise` i tagi, SQL   |
| `translations-pl.mjs`    | Polskie nazwy i opisy (kroki) każdego wstawianego ćwiczenia                |
| `generate-migration.mjs` | Pobiera dataset (przypięty commit) i zapisuje obie migracje                |
| `mapping.test.mjs`       | Testy reguł (`node --test scripts/free-exercise-db-seed/mapping.test.mjs`) |

Wynik (dwie migracje, obie generowane):

- `libs/database/prisma/migrations/20261107100000_seed_free_exercise_db/migration.sql` — wiersze
  (id, nazwa, opis);
- `libs/database/prisma/migrations/20261107150100_tag_free_exercise_db/migration.sql` — ich tagi
  (`bodyParts`, `trainingTypes`). Osobno, bo kolumny tagów dodaje dopiero ręczna migracja
  `20261107150000_exercise_tags_and_legacy_pl`.

```bash
node scripts/free-exercise-db-seed/generate-migration.mjs
# offline, z lokalnej kopii dist/exercises.json:
node scripts/free-exercise-db-seed/generate-migration.mjs --input ścieżka/exercises.json
```

## Co trafia do bazy

- **Kategoria `stretching`** (123 pozycje w datasecie, łącznie z rolowaniem SMR) →
  **102 nowe ćwiczenia**. Aplikacja jest po polsku, więc nazwy i opisy to **polskie tłumaczenia**
  tekstu z datasetu (Unlicense pozwala na dowolne przeróbki) z `translations-pl.mjs`:
  `description` = przetłumaczone kroki `instructions`, po jednym w linii (skrócone tam, gdzie
  oryginał się rozwleka, odległości w cm). **Bez zdjęć** — `media` zostaje puste (zdjęcia były
  tylko przy części ćwiczeń i wyglądały dziwnie, aplikacja ich nie pokazuje).
- **Partie ciała** (`bodyParts`, klucze `BODY_PARTS` z `libs/domain/src/lib/training/body-parts.ts`):
  `primaryMuscles` + `secondaryMuscles` z datasetu przez `MUSCLE_BODY_PARTS` (np. `lats`,
  `lower back`, `middle back`, `traps` → `back` / Plecy; `adductors`, `abductors` → `hips` /
  Biodra; `quadriceps` → `quads` / Przód ud). Nieznany mięsień = błąd generatora.
  `EXTRA_BODY_PARTS` dokłada Biodra kilku rozciąganiom zginaczy bioder i pachwin, których mięśnie
  tego nie mówią.
- **Typy treningu** (`trainingTypes`) z kategorii datasetu: `stretching` (z rolowaniem SMR) →
  `stretching`, kategorie siłowe → `strength`. Wstawiamy tylko `stretching`, więc wszystkie 102
  wiersze to rozciąganie. Wiersze ręcznego i starego seedu taguje ręcznie
  `20261107150000_exercise_tags_and_legacy_pl` (zwisy → `hangboard`, podciąganie → `hangboard` +
  `strength`).
- **Każde wstawiane ćwiczenie musi mieć tłumaczenie** — generator przerywa z błędem, gdy go
  brakuje (np. nowa pozycja po zmianie `DATASET_COMMIT`) albo gdy w mapie zostało tłumaczenie
  pozycji, której już nie wstawiamy. Angielski tekst datasetu nigdy nie trafia do bazy.
- **Pominięte (13):** rozciąganie z partnerem (PNF) — w domu, solo, bezużyteczne. Lista:
  `EXCLUDED` w `mapping.mjs`.
- **Duplikaty ręcznego seedu (8)** — np. Child's Pose → `child's pose`, Kneeling Hip Flexor →
  `lunge`: nie są wstawiane drugi raz. Istniejący wiersz (i plany, które na niego wskazują)
  zostaje bez zmian. Mapa: `COVERED_BY_EXISTING`. Polskie nazwy i opisy ręcznego seedu (był po angielsku i jest już
  wdrożony) nadaje osobna migracja `20261107130000_translate_training_content_pl` — tylko tam,
  gdzie tekst wciąż jest oryginalnym angielskim. Generator czyta z niej polskie nazwy, żeby
  pilnować kolizji nazw.
- **Id** = `11000000-0000-0000-0000-` + 12 znaków sha256 z id w datasecie — deterministyczne,
  niezależne od kolejności. Ręczny seed to `10000000-…`, plany `20000000-…`, pozycje `30000000-…`.
  Seed jest idempotentny (`ON CONFLICT DO NOTHING`), tagi to `UPDATE` po id.

**Wdrożonej migracji nie regenerujemy** — Prisma pilnuje sumy kontrolnej. Nowa wersja datasetu
(zmiana `DATASET_COMMIT`) albo zmiana reguł = nowy folder migracji (zmień `seedOutputPath` /
`tagOutputPath` w `generate-migration.mjs`), a w nim tylko różnica.

## Własne opisy, ćwiczenia i protokoły hangboardowe

Otwartej bazy dla hangboardu nie ma — własne treści dopisujesz ręcznie, **zawsze nową migracją**
(nie kodem w TS, nie edycją starych migracji):

```bash
mkdir libs/database/prisma/migrations/$(date -u +%Y%m%d%H%M%S)_own_training_content
# migration.sql w środku; lokalnie (Postgres z docker-compose.dev.yml, z libs/database):
pnpm exec prisma migrate deploy
# na Pi wdroży ją serwis `migrate` z docker-compose.yml
```

Konwencja id (stałe literały, żeby plany mogły się do nich odwołać, a migracja była idempotentna):
własne ćwiczenia `12000000-0000-0000-0000-…`, własne plany `22000000-…`, ich pozycje `32000000-…`.
Każde ćwiczenie potrzebuje co najmniej jednego `trainingTypes` (inaczej nie pojawi się w wyborze
ćwiczeń żadnego planu) i powinno mieć `bodyParts` (filtr partii ciała).

```sql
-- Własny opis zamiast tłumaczenia z datasetu:
UPDATE "Exercise" SET "name" = 'kot-krowa', "description" = 'Na czworakach…'
WHERE "id" = '11000000-0000-0000-0000-…';

-- Własne ćwiczenie + protokół (plan) hangboardowy:
INSERT INTO "Exercise" ("id", "name", "description", "media", "bodyParts", "trainingTypes") VALUES
('12000000-0000-0000-0000-000000000001', 'Repeaters 7/3 (20 mm, półzacisk)',
 '7 s zwisu, 3 s przerwy, 6 powtórzeń w serii.', ARRAY[]::TEXT[],
 ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[])
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "Routine" ("id", "userId", "name", "type") VALUES
('22000000-0000-0000-0000-000000000001', NULL, 'Repeaters 7/3', 'hangboard')
ON CONFLICT ("id") DO NOTHING;

-- Pozycja planu: durationS XOR reps; restS = przerwa między seriami.
INSERT INTO "RoutineItem" ("id", "routineId", "exerciseId", "order", "sets", "durationS", "reps", "restS") VALUES
('32000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000001',
 '12000000-0000-0000-0000-000000000001', 0, 6, 7, NULL, 3)
ON CONFLICT ("id") DO NOTHING;
```

`UPDATE` własnego opisu jest bezpieczny wobec tego seedu: migracja datasetu nigdy nie nadpisuje
`name`/`description` istniejących wierszy.
