# NOTES-133 — typy tekstowe na dużym ekranie

Prototyp: `133-typy-tekstowe.html` (rama z #132, wersja 2). Ticket: therrlupardo/lifehub#133.

Pytanie: jak wyglądają slajd pytania i slajd odpowiedzi dla typów Kim jestem, Pytanie otwarte
(dawniej `liczba`), ABC, Wymień i Wspólny klub.

## Werdykt

- **Kim jestem:** cały tekst od razu, bez odsłaniania zdań po kolei (kartki, stały 1 pkt).
  Najdłuższy tekst (pl-10, 454 znaki) mieści się po automatycznym zmniejszeniu czcionki.
  Slajd odpowiedzi zostawia tekst małą czcionką, żeby dało się do niego odwołać.
- **Pytanie otwarte:** typ `liczba` zmienia nazwę na `otwarte`, etykieta „Pytanie”.
  Odpowiedź z kilku części to jedna linia (`answer`) plus `answerDetail`; punktowane części
  opisuje etykieta punktacji.
- **ABC:** pionowa lista 2–4 opcji; na odpowiedzi poprawna zielona, reszta wyszarzona,
  pod spodem `answerDetail`.
- **Wymień:** bez osobnej liczby nad listą, bo numeracja pokazuje liczbę pozycji. Do 8 pozycji
  jedna kolumna, 9–20 dwie, powyżej 20 import odrzuca pytanie. `required` = ile trzeba wymienić,
  gdy mniej niż wszystkie odpowiedzi.
- **Wspólny klub:** sama nazwa klubu. Herby docelowo w assetach albo linkowane z zewnętrznych
  źródeł (mgła mapy).

Kształt danych bez zmian względem Kontraktu typu (#131), poza nazwą typu `otwarte`.
