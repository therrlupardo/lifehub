---
id: 010
title: Limity roczne kont emerytalnych w aplikacji
type: grilling
status: open
assignee:
github: #84
blocked_by: [002, 003]
---

## Pytanie

Jak w aplikacji wygląda **coroczny input limitów IKE/IKZE/OIPE** i liczenie „ile zostało do
limitu”?

Do rozstrzygnięcia:

- Gdzie i kiedy ustawia się limit (raz w roku, osobny formularz — nie w kreatorze miesiąca?),
  co, gdy limitu na nowy rok jeszcze nie ma.
- Skąd biorą się wpłaty: przelewy własne na konto emerytalne z wyciągu vs wpłata ręczna
  (np. z konta, którego nie importujemy).
- **Ręczny input czy tabela referencyjna?** Na wejściu ustalono coroczny input. Limity są jednak
  publikowane w M.P. i deterministyczne (mnożnik × podstawa), więc można je zasiewać migracją
  co roku i zostawić ręczne nadpisanie. Do rozstrzygnięcia, plus status JDG (mnożnik ×1,8 dla IKZE).
- Research potwierdził zasadę: jedno konto każdego typu (drugie traci ulgę), więc limit jest
  per typ = per konto. Czy aplikacja ostrzega przed drugim kontem tego samego typu?
- Czy pokazujemy, kiedy użytkownik spełni warunki wypłaty (wiek + wpłaty w ≥5 latach)?
- Przełom roku: wpłata w grudniu zaksięgowana w styczniu.

**Czy jest API? (pytanie z przeglądu prototypu, 2026-11-05)** Nie ma oficjalnego API z limitami.
Limit wynika z jednej liczby — prognozowanego przeciętnego wynagrodzenia z ustawy budżetowej
(IKE/OIPE ×3, IKZE ×1,2, IKZE JDG ×1,8) — i jest ogłaszany obwieszczeniem w Monitorze Polskim
pod koniec roku. Akty są dostępne przez ELI API Sejmu (`api.sejm.gov.pl/eli`), ale to tekst aktu,
nie liczba: automat musiałby znaleźć właściwe obwieszczenie i sparsować kwotę. Kruche, jedno
źródło błędu raz w roku. Propozycja do grillowania:
  - **Domyślnie: wiersz na rok w tabeli referencyjnej, zasiany migracją** (zgodnie z konwencją
    projektu), dopisywany w grudniu.
  - **Fallback w aplikacji:** brak limitu na bieżący rok → kafelek „brak limitu na 2027 — wpisz”
    i ręczne nadpisanie per użytkownik (albo wpisanie jednej liczby — podstawy — i wyliczenie trzech
    limitów).
  - Przycisk „odśwież z Monitora Polskiego” — poza MVP, tylko jeśli ręczny input zacznie uwierać.

## Odpowiedź
