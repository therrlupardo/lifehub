# Plan — Issue #13: Tryb zawodów — ekran sesji (pasek poziomu)

Rozszerza istniejący 3-krokowy kreator sesji (`apps/web/src/app/climbing/session-entry/`)
o tryb **Zawody** wg rozstrzygniętego prototypu **019** (wariant A „Pasek poziomu").
Backend jest gotowy: `CreateSessionDto` obsługuje `format: COMPETITION`, `compConfig`,
`competitionEntries`, a `climbing.service` (API) je zapisuje. Ta praca jest **wyłącznie
front-endowa** (label `typ:ui`).

Design i model są rozstrzygnięte grillingiem (patrz CONTEXT.md „Language — wspinaczka”)
i prototypem 019. Kontrolka wyniku = pełnowierszowy pasek segmentów, tap = „wynik do tego
szczebla" (kaskada egzekwowana w UI), tap na aktywnym szczeblu cofa o jeden.

## Global Constraints (wiążą każde zadanie)

- **Język:** kod, komentarze (tylko kluczowe), testy, komunikaty błędów po **angielsku**;
  teksty UI (etykiety, przyciski) po **polsku**. (preferencja użytkownika)
- **Daty:** nigdy nie zerować godziny; sesja tworzona po evencie. Reużyć istniejące
  `toEventDate()` z `session-entry.ts` (nie duplikować).
- **Angular nowocześnie:** standalone components, sygnały (`signal`/`computed`/`input`/
  `output`), `ViewEncapsulation.None`, `@if`/`@for`/`@switch` control flow, PrimeNG dla
  kontrolek. Styl: **BEM** w SCSS z prefiksem `lh-*`, `& ` nesting, tokeny `--p-*`
  (motyw PrimeNG/Aurora) i `--lh-*` (skóra), mixiny z `apps/web/src/app/styles/_mixins.scss`.
  Dark = klasa `:root.lh-dark` (nie `prefers-color-scheme`).
- **Tor treningowy (HISTOGRAM) nietknięty behawioralnie.** Istniejące `data-testid`
  i testy `session-entry.spec.ts` mają dalej przechodzić. Model signal-form treningu
  bez zmian; stan zawodów żyje w OSOBNYCH sygnałach (`mode`/`config`/`levels`).
- **Zawody = boulder-only.** W trybie Zawody `discipline` wymuszone na `BOULDER`,
  segment dyscypliny i select skali ukryte.
- **Zapisujemy wszystkie N dróg** (łącznie z poziomem 0 = „nic”). „Zapisz” w trybie
  Zawody jest aktywne zawsze (positionCount ≥ 1).
- **Quality gate przed oddaniem** (CONTEXT.md): `pnpm nx run-many -t lint test build
  typecheck --all`, potem `pnpm nx format:check --all` (a jeśli zgłasza pliki:
  `pnpm nx format:write` i ponownie check). Wszystko zielone.
- **Terminologia** (CONTEXT.md): **Droga** = byt (boulder); **Pozycja** = jej numer 1..N
  (`position`); **Poziom** = jeden osiągnięty szczebel; **Drabinka** = `nic < zona
  [< zona 2] < top [< flash]`.

## Wzór kaskady (rdzeń — Task 1)

Dla konfiguracji `{ zoneCount (1|2), flashTracked, positionCount }`:
- Drabinka szczebli (bez „nic”): `Z1 [, Z2], Top [, Flash]` — zona 2 tylko gdy
  `zoneCount===2`, flash tylko gdy `flashTracked`.
- `topLevel = zoneCount === 2 ? 3 : 2` (indeks szczebla „Top”, 1-based).
- Dla drogi na poziomie `L` (0 = nic):
  - `position = index + 1`
  - `zonesReached = min(L, zoneCount)`
  - `top = L >= topLevel`
  - `flash = flashTracked && L === topLevel + 1`
- Odwrotność (`entryToLevel`): `flash ? topLevel+1 : top ? topLevel : zonesReached`.
- Liczniki (`summarize`): `top = #{L | L >= topLevel}`, `flash = flashTracked ?
  #{L | L === topLevel+1} : 0`, `zones = Σ min(L, zoneCount)`.

---

## Task 1 — Moduł domenowy `competition-ladder.ts` (czysty + testy)

**Cel:** cała reguła kaskady jako czysty, framework-free moduł, w pełni testowalny bez
Angulara. Komponenty tylko go wołają.

**Pliki (nowy folder `apps/web/src/app/climbing/competition/`):**
- `competition-ladder.ts`
- `competition-ladder.spec.ts`

**Kontrakt (dokładnie te sygnatury i nazwy):**

```ts
/** Competition format: generates the ladder and the route list. Mirrors CompConfigDto. */
export interface CompetitionConfig {
  zoneCount: 1 | 2;
  flashTracked: boolean;
  positionCount: number;
}

/** One competition route result, ready for the API. Mirrors CompetitionEntryDto. */
export interface CompetitionEntryInput {
  position: number;
  zonesReached: number;
  top: boolean;
  flash: boolean;
}

/** One rung of the result ladder (excludes "nic"). */
export interface LadderRung {
  key: 'z1' | 'z2' | 'top' | 'flash';
  kind: 'zone' | 'top' | 'flash'; // drives the result colour
  short: string;                  // 'Z1' | 'Z2' | 'Zona' | 'Top' | 'Flash'
  name: string;                   // 'Zona 1' | 'Zona' | 'Zona 2' | 'Top' | 'Flash'
}

/** The ordered rungs for a config. zoneCount 1 => single "Zona" (short "Zona"). */
export function ladder(config: CompetitionConfig): LadderRung[];
/** 1-based level index of the Top rung. */
export function topLevel(config: CompetitionConfig): number;
/** Highest reachable level = ladder(config).length. */
export function maxLevel(config: CompetitionConfig): number;
/** Derive the API entry from a route's level (0 = nic). */
export function levelToEntry(level: number, position: number, config: CompetitionConfig): CompetitionEntryInput;
/** Inverse of levelToEntry (hydration / round-trip). */
export function entryToLevel(entry: CompetitionEntryInput, config: CompetitionConfig): number;
/** Result colour bucket for a level: '' (nic) | 'zone' | 'top' | 'flash'. */
export function resultKind(level: number, config: CompetitionConfig): '' | 'zone' | 'top' | 'flash';
/** Live counters over all routes. */
export function summarize(levels: number[], config: CompetitionConfig): { top: number; zones: number; flash: number };
```

**Szczegóły `ladder`:**
- `zoneCount===1`: `[{key:'z1',kind:'zone',short:'Zona',name:'Zona'}, {key:'top',...}, (flash?)]`
- `zoneCount===2`: `[{z1 short 'Z1' name 'Zona 1'}, {z2 short 'Z2' name 'Zona 2'}, {top}, (flash?)]`
- `top`: `{key:'top',kind:'top',short:'Top',name:'Top'}`; `flash` (gdy `flashTracked`):
  `{key:'flash',kind:'flash',short:'Flash',name:'Flash'}`.

**Testy (`competition-ladder.spec.ts`) — pokryć minimum:**
- `ladder`: skład dla 4 kombinacji (zoneCount 1/2 × flash on/off); długości 2/3/3/4.
- `topLevel`/`maxLevel`: 2/3 wg zoneCount; maxLevel rośnie o 1 z flashem.
- `levelToEntry`: pełna drabinka dla `{zoneCount:2,flash:true}` — level 0→(0,f,f),
  1→(1,f,f), 2→(2,f,f), 3→(2,top,f), 4→(2,top,flash). Oraz `{zoneCount:1,flash:false}`:
  0→(0,f,f), 1→(1,f,f), 2→(1,top,f). Sprawdzić `position` przekazywane 1:1.
- `entryToLevel`: round-trip `levelToEntry` → `entryToLevel` = identyczność dla każdego
  poziomu w obu konfiguracjach.
- `summarize`: dla `levels=[0,1,2,3,4]`, `{zoneCount:2,flash:true}` → `{top:2, flash:1,
  zones: 0+1+2+2+2=7}`. Dla `flashTracked:false` flash zawsze 0.
- `resultKind`: 0→'', zona→'zone', top→'top', flash→'flash'.

**Uwaga:** żadnych importów Angulara. Test uruchamiany tym samym runnerem co reszta `web`
(`@angular/build:unit-test`, vitest — `describe/it/expect`).

---

## Task 2 — Rozszerzenie typów front-service (`climbing.service.ts`)

**Cel:** front-service umie wysłać sesję zawodów. Tylko typy + drobny komentarz; logika
`createSession` bez zmian (POST już generyczny).

**Plik:** `apps/web/src/app/climbing/climbing.service.ts`

**Zmiany:**
- `SessionFormat`: `'HISTOGRAM' | 'COMPETITION'` (usuń/zaktualizuj komentarz „competitions
  are a separate flow (#19)” — teraz zintegrowane).
- Zaimportuj z modułu domenowego (Task 1), NIE duplikuj:
  `import { CompetitionConfig, CompetitionEntryInput } from './competition/competition-ladder';`
- Rozszerz `CreateSessionRequest`:
  ```ts
  export interface CreateSessionRequest {
    date: string;
    discipline?: Discipline;
    format: SessionFormat;
    scaleId?: string;                 // HISTOGRAM
    compConfig?: CompetitionConfig;   // COMPETITION
    durationMin?: number;
    kcal?: number;
    notes?: string;
    entries?: SessionEntryInput[];            // HISTOGRAM
    competitionEntries?: CompetitionEntryInput[]; // COMPETITION
  }
  ```
- Pola backendu: `compConfig` (zoneCount/flashTracked/positionCount) i `competitionEntries`
  (position/zonesReached/top/flash) — nazwy 1:1 z `CompConfigDto`/`CompetitionEntryDto`.

**Interfejsy dla kolejnych zadań:** `CreateSessionRequest` jest odtąd unią treningu i
zawodów rozróżnianą po `format`.

**Test:** istniejące testy serwisu (jeśli są) mają przejść; nowy test nieobowiązkowy
(to same typy). Nie psuć `climbing.service` API.

---

## Task 3 — Komponent prezentacyjny `CompetitionStep` (krok 2)

**Cel:** krok 2 trybu Zawody — liczniki na żywo + lista dróg z paskami poziomu. Czysto
prezentacyjny (stan w rodzicu). Wariant A prototypu 019.

**Pliki (folder `apps/web/src/app/climbing/competition/`):**
- `competition-step.ts`, `competition-step.html`, `competition-step.scss`,
  `competition-step.spec.ts`

**Kontrakt komponentu:**
- `selector: 'lh-competition-step'`, standalone, `ViewEncapsulation.None`.
- Inputs: `config = input.required<CompetitionConfig>()`, `levels = input.required<number[]>()`.
- Output: `levelChange = output<{ index: number; level: number }>()` — emituje NOWY poziom
  dla drogi o indeksie `index`. Rodzic aktualizuje sygnał `levels`.
- Computed: `rungs = computed(() => ladder(this.config()))`,
  `counters = computed(() => summarize(this.levels(), this.config()))`,
  `topAt = computed(() => topLevel(this.config()))`.
- Import helperów z `./competition-ladder`.

**Interakcja paska (fill-to-here):** dla drogi `i` i szczebla o 1-based poziomie `lvl`:
tap → `levelChange.emit({ index: i, level: this.levels()[i] === lvl ? lvl - 1 : lvl })`.
Segment „wypełniony” gdy `levels()[i] >= lvl` — klasa `--fill` + klasa koloru wg
`rung.kind` (`zone`/`top`/`flash`).

**Szablon (struktura, BEM `lh-comp`):**
- `<div class="lh-comp">`:
  - Liczniki: `<div class="lh-comp__counters">` z pigułkami:
    - `<div class="lh-comp__pill lh-comp__pill--top" data-testid="comp-pill-top">
       <b>{{counters().top}}</b>/{{config().positionCount}} top</div>`
    - `... --zones` `data-testid="comp-pill-zones"`: `<b>{{counters().zones}}</b> zon`
    - `@if (config().flashTracked)` `... --flash` `data-testid="comp-pill-flash"`:
      `<b>{{counters().flash}}</b> flash`
  - Lista: `<div class="lh-comp__list">` z `@for (level of levels(); track $index)`:
    - `<div class="lh-comp__row" [class.lh-comp__row--topped]="level >= topAt()"
       [attr.data-testid]="'comp-row-' + ($index + 1)">`
      - `<span class="lh-comp__pnum" [attr.data-testid]="'comp-pnum-' + ($index+1)">{{$index+1}}</span>`
      - `<div class="lh-comp__bar">` z `@for (rung of rungs(); track rung.key)` (użyj
        `$index` jako `li`, `lvl = li + 1`):
        - `<button type="button" class="lh-comp__seg"
           [class.lh-comp__seg--fill]="level >= lvl"
           [class]="'lh-comp__seg--' + rung.kind"  (dołóż warunkowo, nie nadpisuj powyższego)
           [attr.data-testid]="'comp-seg-' + (rowIndex+1) + '-' + rung.key"
           (click)="onTap(rowIndex, lvl)">{{ rung.short }}</button>`

  (Uwaga na zagnieżdżone `@for`: przypisz indeks wiersza do zmiennej, np. przez
  `@for (level of levels(); track $index; let row = $index)` i użyj `row` w środku.)

- `onTap(index, lvl)`: `this.levelChange.emit({ index, level: this.levels()[index] === lvl ? lvl - 1 : lvl })`.

**SCSS + tokeny wyniku:** dodaj semantyczne tokeny koloru wyniku do
`apps/web/src/app/styles/_tokens.scss` (light w `:root`, dark w `:root.lh-dark`), bo
używa ich też mapa w kroku 3 (Task 4). Wartości startowe z prototypu (dostrój do legibility
light+dark, tekst = kolor „ink”):
```
:root {
  --lh-comp-zone: #f0a63a;  --lh-comp-zone-ink: #201503;
  --lh-comp-top:  #4caf7d;  --lh-comp-top-ink:  #06210f;
  --lh-comp-flash: hsl(265, 45%, 62%); --lh-comp-flash-ink: #17082b;
}
:root.lh-dark { /* dostrój jasność jeśli trzeba dla kontrastu na ciemnym tle */ }
```
Pasek: pełnowierszowy, segmenty `flex:1`, wysokość ~2.6rem, radius `--lh-radius-sm`,
niewypełniony = `--lh-track`/muted; wypełniony wg `--fill` + `--zone/-top/-flash` (tło =
kolor, tekst = `-ink`). Liczniki jak `lh-session` pill/caption. `touch-action: manipulation`.
Trzymaj `min-height:0; overflow-y:auto` na `&__list` (lista może mieć 30+ dróg).

**Testy (`competition-step.spec.ts`):**
- Render N wierszy = `positionCount`; liczba segmentów w wierszu = `ladder(config).length`.
- Pigułka flash ukryta gdy `flashTracked:false`.
- Tap na segmencie poziomu `lvl` na drodze z niższym poziomem → emit `{index, level: lvl}`;
  tap na aktywnym (level===lvl) → emit `{index, level: lvl-1}`.
- Segmenty `--fill` dla wszystkich `lvl <= level` (kaskada wizualna).
- Liczniki (`comp-pill-*`) odbijają `summarize`.
Użyj `ComponentRef.setInput` do ustawiania `config`/`levels` i spy na `levelChange`.

---

## Task 4 — Integracja w powłoce `SessionEntry` (segment trybu, kroki 1/2/3, zapis)

**Cel:** spiąć wszystko: segment Trening/Zawody w kroku 1, panel formatu, wpięcie
`CompetitionStep` w kroku 2, mapa+kafle zawodów w kroku 3, rozgałęziony zapis. Tor
treningowy bez zmian behawioralnych. To zadanie integracyjne (najbardziej złożone).

**Pliki:** `apps/web/src/app/climbing/session-entry/session-entry.ts` + `.html` +
`.scss` + `.spec.ts`.

**TS — nowe pola/sygnały (osobne, poza `sessionForm`):**
- `import { CompetitionConfig } from '../competition/competition-ladder';` oraz
  `levelToEntry, ladder, topLevel, maxLevel, resultKind, summarize` wg potrzeb, oraz
  `import { CompetitionStep } from '../competition/competition-step';` (dodaj do `imports`).
- `protected readonly mode = signal<'SCALE' | 'COMP'>('SCALE');` (domyślnie Trening).
- `protected readonly config = signal<CompetitionConfig>({ zoneCount: 2, flashTracked: true, positionCount: 20 });`
- `protected readonly levels = signal<number[]>([]);`
- `modeOptions = [{label:'Trening', value:'SCALE'}, {label:'🏆 Zawody', value:'COMP'}]`,
  `zoneOptions = [{label:'1',value:1},{label:'2',value:2}]`,
  `flashOptions = [{label:'Tak',value:true},{label:'Nie',value:false}]`.
- `protected readonly compCounters = computed(() => summarize(this.levels(), this.config()));`
- `protected readonly compSquares = computed(() => this.levels().map((L,i) => ({ position:i+1, kind: resultKind(L, this.config()) })));`
- `protected readonly compTopLevel = computed(() => topLevel(this.config()));`

**Zachowanie:**
- Zmiana trybu: gdy `mode()==='COMP'`, wymuś `discipline='BOULDER'` w modelu
  (`this.model.update(m => ({...m, discipline:'BOULDER'}))`).
- `ensureLevels()`: dopasuj długość `levels` do `positionCount` zachowując istniejące
  wartości (truncate lub pad zerami). Wołaj przy wejściu w krok 2 w trybie COMP oraz po
  zmianie `positionCount`.
- `onLevelChange({index, level})`: `this.levels.update(a => a.map((v,i)=> i===index ? level : v))`.
- `canLeaveStep1()`: `mode()==='COMP' ? true : this.model().scaleId !== null`.
- `next()`: bez zmian; dodatkowo gdy przechodzi 1→2 w COMP, wywołaj `ensureLevels()`.
  (Ewentualnie w `goTo(2)` też, jeśli używane.)
- `submit()`: rozgałęzić po `mode()`:
  - SCALE: dotychczasowa ścieżka (guard `scaleId!==null && totalAscents()>0`) bez zmian.
  - COMP: guard tylko `positionCount>=1` (zawsze spełniony). Zbuduj request:
    ```ts
    const cfg = this.config();
    const request: CreateSessionRequest = {
      date: toEventDate(model.date).toISOString(),
      discipline: 'BOULDER',
      format: 'COMPETITION',
      compConfig: cfg,
      durationMin: this.durationMin(model),
      kcal: model.kcal ?? undefined,
      notes: model.notes.trim() || undefined,
      competitionEntries: this.levels().map((L, i) => levelToEntry(L, i + 1, cfg)),
    };
    ```
    Ten sam `createSession(...).subscribe` + toast „Zapisano” + nawigacja do historii.
    W COMP NIE wołaj `rememberChoices` skali (skala nie dotyczy); zapamiętanie dyscypliny
    pomiń (boulder to i tak domyślny). Reużyj istniejącej gałęzi success/error.
- Wydziel wspólną obsługę odpowiedzi, żeby nie duplikować bloku `subscribe` (np. prywatne
  `private send(request: CreateSessionRequest, remember?: () => void)`).

**HTML — krok 1:**
- Na górze panelu (nad/pod datą) dodaj `lh-field` „Tryb sesji” z `p-selectbutton`
  `[options]="modeOptions"` bind do `mode` (użyj `(onChange)`/`[ngModel]` lub `model`-sygnału;
  selectbutton nie jest w signal-form, więc steruj przez `[ngModel]`+`(ngModelChange)` albo
  `value`/`onChange` → `setMode($event)`), `data-testid="mode-select"`.
- `@if (mode() === 'SCALE')`: pokaż istniejące pola Dyscyplina + Skala (bez zmian).
- `@if (mode() === 'COMP')`: pokaż panel formatu `lh-comp-config` (BEM), data zostaje
  widoczna dla obu trybów:
  - „Zony na drodze”: `p-selectbutton [options]="zoneOptions"` → `config().zoneCount`
    (`data-testid="zone-count-select"`).
  - „Liczymy flashe”: `p-selectbutton [options]="flashOptions"` → `config().flashTracked`
    (`data-testid="flash-tracked-select"`).
  - „Liczba dróg”: `p-inputnumber [showButtons]="true" [min]="1"` → `config().positionCount`
    (`data-testid="position-count-input"`). Po zmianie: zaktualizuj `config` sygnał
    (przez handler, np. `setPositionCount(n)`), potem `ensureLevels()`.
- Przycisk „Dalej” kroku 1 bez zmian (`[disabled]="!canLeaveStep1()"`).

**HTML — krok 2:**
- `@if (mode() === 'COMP') {`
  `<lh-competition-step [config]="config()" [levels]="levels()" (levelChange)="onLevelChange($event)" data-testid="competition-step" />`
  `} @else {` … istniejąca lista histogramu (bez zmian) … `}`
- Pinned `&__total` („Razem przejść”) tylko dla SCALE: owiń `@if (mode()==='SCALE')`.
- Stopka nav (Wstecz/Dalej) wspólna.

**HTML — krok 3:**
- Pola metadanych (czas/kcal/notatka) wspólne (bez zmian).
- Blok summary `@switch (mode())`:
  - `@case ('SCALE')`: istniejący histogram (bez zmian).
  - `@case ('COMP')`: mapa + legenda + kafle:
    - `<div class="lh-comp-map" data-testid="comp-map">` z `@for (sq of compSquares(); track sq.position)`:
      `<button type="button" class="lh-comp-map__sq" [class]="sq.kind ? 'lh-comp-map__sq--'+sq.kind : ''"
       [attr.data-testid]="'comp-square-'+sq.position" (click)="goTo(2)">{{ sq.position }}</button>`
    - Legenda (zona/top/flash — flash tylko gdy `config().flashTracked`).
    - Kafle `lh-comp-tiles`: Topy `{{compCounters().top}}/{{config().positionCount}}`
      (`data-testid="comp-tile-top"`), Zony `{{compCounters().zones}}`
      (`data-testid="comp-tile-zones"`), Flashe `{{config().flashTracked ? compCounters().flash : '—'}}`
      (`data-testid="comp-tile-flash"`).
- Przycisk „Zapisz”: label i disabled zależne od trybu:
  - SCALE: `[disabled]="totalAscents() === 0"` „Zapisz sesję” (bez zmian).
  - COMP: aktywny zawsze, label „Zapisz sesję zawodów”. (Rozdziel przez `@if (mode())`
    albo bindingi na label/disabled.)

**SCSS (`session-entry.scss`):** dołóż klasy `lh-comp-config` (panel formatu: `@include
surface`-lite lub border-left akcentowy jak w prototypie, wiersze label↔kontrolka
space-between), `lh-comp-map` (flex-wrap kwadratów 1.875rem, kolory wg `--lh-comp-*`+`-ink`),
`lh-comp-map__legend`, `lh-comp-tiles` (grid 3 kolumny, kafle `@include surface`, wartości
w kolorach wyniku). Reużyj tokenów `--lh-comp-*` z Task 3. Trzymaj się BEM + `--p-*`/`--lh-*`.

**Testy (`session-entry.spec.ts` — dołóż, nie psuj istniejących):**
- Domyślnie `mode()==='SCALE'`; pola Dyscyplina/Skala widoczne, panel formatu ukryty.
- Przełączenie na COMP (`setMode('COMP')` lub klik selectbutton): Skala/Dyscyplina znikają,
  panel formatu widoczny; `discipline` w modelu = `'BOULDER'`.
- W COMP `canLeaveStep1()===true` bez wyboru skali.
- Wejście w krok 2 w COMP generuje `levels` długości `positionCount` (same 0);
  `<lh-competition-step>` obecny.
- `onLevelChange` aktualizuje `levels`.
- Krok 3 w COMP: `comp-map` ma `positionCount` kwadratów; kafle odbijają `summarize`.
- `submit()` w COMP woła `climbing.createSession` z: `format:'COMPETITION'`,
  `compConfig` = config, `competitionEntries` długości `positionCount`, wpis dla drogi z
  poziomem top ma `top:true` i poprawne `zonesReached`, brak `scaleId`. Mockuj `ClimbingService`.
- Ścieżka SCALE `submit()` bez zmian (istniejący test zielony).

---

## Kolejność i zależności

- **Task 1 → Task 2** (service importuje typy z ladder), **Task 1, 3 → Task 4**,
  **Task 3 → Task 4** (shell osadza `CompetitionStep`, reużywa tokeny `--lh-comp-*`).
- Wykonanie sekwencyjne: 1, 2, 3, 4 (żadnych równoległych implementatorów).
- Po Task 4: pełny quality gate `--all`.
