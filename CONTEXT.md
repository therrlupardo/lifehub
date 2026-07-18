# lifehub

Osobista aplikacja (PWA, self-host) spinająca cele roczne z modułami-źródłami danych: wspinaczka,
rozciąganie, książki, kalorie/waga, aktywności. Ten dokument utrwala język domeny; decyzje
przekrojowe mieszkają w [docs/adr/](docs/adr/).

## Język

### Konta i własność (multi-user)

**Owner**:
Konto założyciela (Mateusz), do którego należą wszystkie dane sprzed uruchomienia modułu kont.
_Avoid_: admin, root.

**Krąg zaufany**:
Zbiór 1–5 znanych osób z dostępem do aplikacji, wyłącznie na zaproszenie ownera. Sufit ambicji
multi-user; nie ma otwartej rejestracji ani obcych użytkowników.
_Avoid_: tenant, organizacja, klient.

**Zaproszenie**:
Jedyna droga wejścia nowego konta — owner generuje, zapraszany ustawia własne hasło.
_Avoid_: rejestracja, sign-up.

**Katalog globalny**:
Dane referencyjne/autorskie współdzielone przez cały krąg (bez `userId`): `GradeScale`, `Exercise`,
`Routine`, `Book` (metadane), `Recipe`, produkty Open Food Facts. Dorzucona przez kogokolwiek
skala/ćwiczenie/rutyna/przepis jest widoczna dla wszystkich.
_Avoid_: seed (to tylko sposób zasilenia katalogu, nie jego zakres).

**Dane per-user**:
Zdarzenia, pomiary i cele należące do jednego konta (`userId` NOT NULL): `Goal`,
`ClimbingSession`/`SessionEntry`/`CompetitionEntry`, sesja rozciągania, `Reading`, `DiaryEntry`,
`BodyMeasurement`, `Activity`, `ReminderRule`, `manual_entries`.

## Relationships

- **Owner** i pozostali członkowie **kręgu zaufanego** to instancje `User`.
- Byt z **katalogu globalnego** nie ma właściciela — widzi go każdy `User`.
- Byt **per-user** należy do dokładnie jednego `User`; zapytania filtrują po `userId`.
- **Routine** (plan) jest globalna; jej **wykonanie** (sesja rozciągania) jest per-user.
- **Book** (metadane) jest globalna; **Reading** (status przeczytania) jest per-user.
- **Kręgosłup celów** liczy postęp **Goal** w obrębie `userId` właściciela celu.

## Flagged ambiguities

- „użytkownik" znaczył wcześniej „jedyny użytkownik = Mateusz"; po zdjęciu założenia single-user
  rozdzielono: **Owner** (konto-właściciel danych historycznych) vs dowolny **User** w kręgu.
- „skale/ćwiczenia użytkownika" (ticket 017 i model rozciągania) sugerowały prywatne warianty —
  rozstrzygnięte: treść autorska trafia do **katalogu globalnego**, nie jest per-user.
