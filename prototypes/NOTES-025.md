# Prototyp 025 — Finanse: kreator miesiąca + dashboard

Asset dla ticketów mapy [finanse](../wayfinder/finanse/MAP.md):
[Prototyp kreatora miesiąca](../wayfinder/finanse/tickets/011-prototyp-kreatora-miesiaca.md) i
[Prototyp dashboardu finansowego](../wayfinder/finanse/tickets/012-prototyp-dashboardu.md).

Plik: [025-finanse.html](025-finanse.html) — otwórz w przeglądarce. Przełączanie wariantów:
pasek na dole lub strzałki ←/→. Parametry URL: `?s=kreator|dashboard`, `?kv=A|B|C`, `?dv=A|B|C`.

**Uwaga:** powstał przed rozstrzygnięciem ticketów modelu rdzenia, kategorii, importu i reguł. Te
tickety nadal blokują 011/012. Prototyp ma dać materiał do reakcji, a nie zamknąć te decyzje.

## Dane

Zanonimizowana próbka października 2026 (60 operacji z „Listy operacji” mBanku, bez nazwisk, numerów
rachunków i adresów; sumy zgodne z nagłówkiem wyciągu). Syntetyczne: historia czerwiec–wrzesień,
stany kont, limity wpłat, jeden ręczny wydatek z firmy (monitor, 899 zł).

## Kreator miesiąca — 6 kroków

1. **Wyciąg** — walidacja sum z nagłówkiem, rozpoznanie rodzajów, ostrzeżenie o braku wypłaty.
2. **Stany kont** — poprzedni / obecny / zmiana; eKonto wyliczane z wyciągu (zakłada „Zestawienie”
   z saldem), konto firmowe oznaczone jako „klasa do decyzji”.
3. **Wydatki** — trzy warianty (`kv`):
   - **A — lista z akcjami zbiorczymi:** tabela wszystkich wydatków, zaznacz + ustaw kategorię,
     „zatwierdź propozycje reguł”.
   - **B — po kontrahencie:** jedna decyzja na kontrahenta (Glovo ×9 = jeden wybór), reguła
     zapisywana zawsze.
   - **C — karta po karcie:** jedna transakcja na ekranie, klawisze 1–9, Enter = propozycja,
     reguły zatwierdzane hurtem.
4. **Przychody i zwroty** — rodzaj (przychód / zwrot / przelew własny), powiązanie zwrotu z jednym
   lub kilkoma wydatkami (propozycja 1:1 po kwocie), informacja o zwrocie częściowym.
5. **Ręczne** — wydatki z firmy / gotówka.
6. **Podsumowanie** (dawniej „Uzgodnienie”) — równanie bilansu, kwota niewyjaśniona (zmień stan konta w kroku 2, żeby ją
   zobaczyć), notatka, zamknięcie / ponowne otwarcie miesiąca.

## Dashboard — trzy warianty (`dv`)

- **A — kokpit kafelków:** 4 KPI (stopa oszczędności, wydatki netto, majątek netto, rezerwa),
  wydatki per miesiąc (słupki skumulowane), struktura miesiąca, majątek per klasa, limity, opłaty
  cykliczne.
- **B — opowieść miesiąca:** zdanie-podsumowanie, wodospad przychód → grupy → nadwyżka, największe
  zmiany vs średnia, notatka.
- **C — analityczny:** heatmapa grupa × miesiąc z sumami, przychodem, stopą i notatkami; majątek
  z tabelą.

## Co prototyp wystawia na widok (do reakcji)

- **Miesiąc bez wypłaty** (październik) — stopa oszczędności miesięczna nie ma sensu; prototyp
  pokazuje „—” i średnią 3-mies. (ticket 009).
- **Rozdział zwrotu 1:N** — pierwsza wersja dzieliła zwrot proporcjonalnie na kategorie powiązanych
  wydatków. Po przeglądzie usunięte: roczny Prime + comiesięczne zwroty od współużytkowników nie dają
  się powiązać (ticket 003).
- **Rezerwa: mianownik** — średnie wydatki (7,3 mies.) vs koszt życia minimum (~15 mies.) — duża
  różnica (ticket 009).
- **Podpowiedź z kategorii mBanku bywa myląca** — Prime Video → „książki i multimedia”,
  rower miejski → „parking i komunikacja”, Amazon → „sport” (ticket 007).
- **Wydatek z firmy jako przychód** — w październiku jedyny „przychód” to 899 zł z firmy, co pokazuje
  kruchość tej reguły (ticket 005).

## Werdykt

Przegląd Mateusza, 2026-11-05. Prototyp poprawiony według uwag (domyślnie `kv=B`, `dv=A`).

- **Kreator: wariant B (po kontrahencie)** + rozwijany wiersz dla powtarzających się kontrahentów.
  Pojedynczą pozycję można przekategoryzować jako **wyjątek** (np. Amazon: sport / książka / chemia),
  wyjątek nie zmienia reguły kontrahenta, a zmiana kategorii kontrahenta go nie nadpisuje.
- **Rejestr kont i kategorii — ekran „Konta i kategorie” przy dashboardzie** (przycisk ⚙ na
  dashboardzie, `?s=ustawienia`), nie w kreatorze; krok „Stany kont” tylko do niego linkuje.
  Konta: każdy użytkownik ma własne; dodanie (rodzaj: płynne / inwestycyjne / IKE / IKZE / OIPE /
  firmowe, czy importujemy CSV), zamknięcie konta z saldem 0 (zostaje w historii). Nowe konto zaczyna
  od **stanu otwarcia** — nie psuje bilansu. Kategorie: dodanie kategorii do grupy, nowa grupa
  (szary kolor — 7 slotów palety), archiwizacja zamiast usuwania (znika z list wyboru, historia zostaje).
- **Zwroty bez powiązania z wydatkami** — powiązanie przesunięte poza MVP. Zwrot opcjonalnie
  wskazuje kategorię, którą pomniejsza (reguła po nadawcy), inaczej pomniejsza tylko sumę wydatków.
- **„Uzgodnienie” → „Podsumowanie”** (ostatni krok kreatora; bilans miesiąca jest jego częścią).
- **Bez komunikatu „brak wypłaty w tym miesiącu”** w kroku wyciągu.
- **Dashboard: wariant A (kokpit)**; zmiana majątku m/m na zielono, gdy na plusie, na czerwono,
  gdy na minusie.
- Poprawka techniczna: brak `<!doctype>` → quirks mode → tabele nie dziedziczyły koloru tekstu
  (czarny tekst w ciemnym motywie). W aplikacji nie wystąpi, ale warto pamiętać o tokenach koloru.
- Pytanie o API limitów IKE/IKZE/OIPE → ticket 010.
