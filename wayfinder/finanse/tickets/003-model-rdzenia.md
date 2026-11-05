---
id: 003
title: Model rdzenia — konto, stan konta, transakcja, zwrot, przelew własny, miesiąc
type: grilling
status: open
assignee:
github: #77
blocked_by: []
---

## Pytanie

Jak wygląda **model domeny rdzenia** modułu Finanse? Słownik startowy jest w `CONTEXT.md`
(„Language — finanse”); ten ticket go dociska i ustala relacje.

Do rozstrzygnięcia:

- **`Account`** — klasa (płynne/inwestycyjne/emerytalne), typ, czy znamy jego numer rachunku
  (potrzebny do rozpoznania przelewu własnego), archiwizacja zamkniętego konta (w próbce jest wpływ
  z zamknięcia rachunku w innym banku).
- **`AccountBalance`** — stan na koniec miesiąca. Czy stan jest obowiązkowy dla każdego aktywnego
  konta w każdym miesiącu? Co z kontem otwartym w trakcie miesiąca?
- **`Transaction`** — rodzaj (wydatek/przychód/zwrot/przelew własny), źródło (import/ręczna),
  konto, kategoria. Czy przelew własny to jedna transakcja z kontem docelowym, czy para?
  Co z przelewem własnym, którego druga strona to konto bez importu (stan ręczny)?
- **Zwrot** — przegląd prototypu (2026-11-05): **bez powiązania z wydatkami w MVP**. Zwrot ma
  opcjonalną kategorię, którą pomniejsza (reguła po nadawcy); bez kategorii pomniejsza sumę.
  Do dociśnięcia: czy kategoria zwrotu to ta sama `Category` co wydatku, i jak wygląda zwrot, który
  pomniejsza kategorię w miesiącu bez takich wydatków (roczny Prime, zwroty co miesiąc).
- **Rejestr kont** — konta definiuje użytkownik (każdy własne) na ekranie „Konta i kategorie” przy
  dashboardzie: rodzaj (płynne / inwestycyjne /
  IKE / IKZE / OIPE / firmowe), czy importujemy wyciąg, zamknięcie konta przy saldzie 0. Nowe konto
  zaczyna od **stanu otwarcia** (nie liczy się jako przychód w bilansie).
- **Wyjątek kategorii** — transakcja skategoryzowana inaczej niż reguła kontrahenta (Amazon).
  Flaga na transakcji? Czy wyjątek przeżywa późniejszą zmianę reguły?
- **Miesiąc** — czy jest bytem ze stanem (otwarty → zamknięty), czy można go ponownie otworzyć,
  co blokuje zamknięcie, gdzie żyje notatka i kwota niewyjaśniona (krok „Podsumowanie”).
- Kwoty: znak (wydatek ujemny?) vs rodzaj — jedno źródło prawdy.

## Odpowiedź
