---
id: 003
title: Kontrakt typu pytania — cztery rzeczy, które definiuje każdy typ
type: grilling
status: open
assignee:
blocked_by: [002]
---

## Pytanie

Jak wygląda **kontrakt, który spełnia każdy typ pytania**, i gdzie ten kontrakt fizycznie mieszka?

Ustalone przy wytyczaniu mapy: typ pytania definiuje **cztery rzeczy naraz** — widok hosta, widok
uczestnika, kształt przyjmowanej odpowiedzi, regułę punktacji. Ten ticket ustala *formę* tego
kontraktu; każdy ticket kategorii wypełnia go treścią.

Do rozstrzygnięcia:

- **Rejestr typów w kodzie** — jak wygląda (enum + mapa? klasa per typ? dyskryminowana unia?)
  i co dokładnie musi dostarczyć nowy typ, żeby się wpiąć. Ile miejsc trzeba dotknąć, dodając
  ósmy typ pytania.
- **Kształt konfiguracji** — typ deklaruje schemat swojej konfiguracji (żeby kreator umiał
  wyrenderować formularz), czy każdy typ ma własny, ręcznie napisany ekran kreatora?
- **Kształt odpowiedzi** — jak typ deklaruje, czego oczekuje od uczestnika (`playerId`, zbiór
  `playerId`, wybór z puli, liczba, tekst) i jak kontroler na telefonie wie, co wyrenderować.
- **Funkcja punktująca** — sygnatura. Kółko i krzyżyk punktuje **układ** odpowiedzi (bonus za linię),
  Historia punktuje **moment** (malejąco z odsłoniętymi wskazówkami), Wymień piłkarzy punktuje
  **zbiór**. Czy jedna sygnatura je obsłuży, czy potrzeba kilku wariantów. Uwzględnij furtkę
  na wagę pojedynczego pola ustawianą przy tworzeniu pytania.
- **Sterowanie hostem** — typ deklaruje tryb tury (równoległy / naprzemienny) oraz czy ma
  „kroki" (Historia odsłania wskazówki). Jak odtwarzacz wie, jakie przyciski dać hostowi.
- **Weryfikacja** — kiedy typ potrafi rozstrzygnąć sam (porównanie `playerId` z ustaloną odpowiedzią)
  a kiedy potrzebuje silnika warunków ([ticket 006](006-silnik-warunkow-i-solver.md)).

Wynik ma być na tyle konkretny, żeby ticket kategorii mógł go wypełnić bez wracania do rdzenia.

## Odpowiedź
