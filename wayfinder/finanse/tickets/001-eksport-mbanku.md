---
id: 001
title: Eksport historii z mBanku — który format i co niesie
type: research
status: closed
assignee: claude (research)
github: #75
blocked_by: []
---

## Pytanie

Jakie formaty eksportu historii rachunku oferuje mBank (bankowość internetowa i aplikacja) i który
najlepiej nadaje się do comiesięcznego importu?

Do ustalenia:

- Jakie są warianty eksportu: „Lista operacji” CSV (mamy próbkę — opis w
  [MAP.md](../MAP.md), sekcja „Fakty z próbki”), historia rachunku CSV/PDF, MT940/ELIXIR,
  inne. Czym się różnią?
- Czy któryś wariant niesie **identyfikator transakcji** lub **saldo po operacji** (próbka nie ma
  żadnego z nich — to ważne dla deduplikacji i uzgodnienia)?
- Data operacji vs data księgowania: która jest w którym eksporcie?
- Stabilność formatu: czy mBank zmieniał układ CSV w ostatnich latach, czy kodowanie bywa inne
  (Windows-1250 vs UTF-8), czy kategoria mBanku zawsze jest obecna.
- Limit okresu i liczby operacji w jednym eksporcie.
- Na drugą kolejność (mgła): format CSV Revoluta i eksport z mBanku dla konta firmowego/oszczędnościowego.

## Odpowiedź

**Importujemy „Zestawienie operacji” w CSV**, pobrane z serwisu webowego za zamknięty miesiąc
(Finanse → Historia). „Lista operacji”, czyli nasza próbka, zostaje fallbackiem i źródłem podpowiedzi kategorii.

- W serwisie są dwa eksporty, oba w PDF, HTML i CSV. **Lista operacji** to wynik filtra: ma
  `#Kategoria`, ale nie ma salda ani daty księgowania. **Zestawienie operacji** ma układ wyciągu:
  data księgowania, data operacji, opis, tytuł, nadawca/odbiorca, numer konta, kwota i
  **saldo po operacji**, za to bez kategorii.
- **Żaden eksport klienta indywidualnego nie ma ID transakcji.** Saldo po operacji jest tylko
  w Zestawieniu. Daje ono klucz deduplikacji (rachunek, data księgowania, kwota, saldo), sprawdzanie
  ciągłości łańcucha sald i saldo końcowe do uzgodnienia, bez wpisywania ręcznie stanu eKonta.
- **Format zmienia się po cichu**: zamiana kolumn w Zestawieniu, różnice między eKontem a mBiznesem.
  Kodowanie bywało CP1250. Parser mapuje więc kolumny **po nazwie** i wykrywa kodowanie.
- Historia sięga 5 lat. Eksport z aplikacji mobilnej jest ograniczony, MT940 to płatna usługa
  firmowa, Elixir nie służy do historii.
- Revolut (konto osobiste): CSV z saldem, bez ID, każda waluta w osobnym pliku. Przyda się w mgle.
- **Otwarte:** nie mamy jeszcze prawdziwej próbki Zestawienia (nagłówek, kodowanie, preambuła).
  Zajmuje się tym [Próbka „Zestawienia operacji” z mBanku](016-probka-zestawienia-operacji.md).

Raport: `docs/research-eksport-mbanku.md` na branchu `research/eksport-mbanku`.

