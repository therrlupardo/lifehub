---
id: 002
title: Limity i zasady IKE, IKZE i OIPE
type: research
status: closed
assignee: claude (research)
github: #76
blocked_by: []
---

## Pytanie

Jakie są w 2026 r. (i jak się wyznacza na kolejne lata) **roczne limity wpłat** na IKE, IKZE
(osobno dla osoby prowadzącej JDG) i OIPE, oraz jakie są **warunki wypłaty bez utraty ulgi**
(wiek, staż, zwrot vs wypłata, podatek przy wypłacie z IKZE)?

Do ustalenia:

- Limity 2026 i reguła ich wyliczania (krotność przeciętnego wynagrodzenia) — żeby input „raz do
  roku” był łatwy do zweryfikowania.
- Czy limit OIPE jest osobny, czy dzielony z IKE/IKZE (OIPE może mieć subkonta IKE i IKZE).
- Wiek i warunki wypłaty — potrzebne dla rezerwy (dlaczego emerytalne się nie liczą) i dla
  przyszłego „pomostu” w prognozie FIRE.
- Czy wpłata liczy się do limitu po dacie zlecenia, czy zaksięgowania (przełom roku).

## Odpowiedź

- **Limity 2026:** IKE 28 260 zł, IKZE 11 304 zł (JDG 16 956 zł), OIPE 28 260 zł. **Na 2027
  ogłoszono IKZE:** 12 039,60 zł (JDG 18 059,40 zł). IKE i OIPE na 2027 jeszcze nie ogłoszono,
  z reguły wychodzi ~30 099 zł (niepotwierdzone).
- **Reguła:** mnożnik × prognozowane przeciętne wynagrodzenie. Mnożniki: IKE ×3, IKZE ×1,2,
  IKZE dla JDG ×1,8, OIPE ×3. Limit nie spada względem poprzedniego roku. Ogłoszenie w M.P. do końca
  roku poprzedniego, zwykle od końca października do grudnia. Kontrola krzyżowa: limit / mnożnik
  daje tę samą podstawę dla wszystkich typów.
- **OIPE ma osobny, niezależny limit.** Polskie subkonto OIPE to odrębny produkt, a nie subkonto
  IKE lub IKZE.
- **Wypłata:** IKE i OIPE od 60 lat (55 z uprawnieniami emerytalnymi) przy wpłatach w ≥5 latach,
  bez podatku. IKZE od 65 lat przy wpłatach w ≥5 latach, podatek 10%. Zwrot przed czasem: IKE
  i OIPE płacą 19% od zysku, IKZE całą kwotę według skali.
- **Przełom roku:** limit liczy instytucja według daty zaksięgowania. Dla ulgi IKZE w PIT liczy się
  data obciążenia rachunku, więc te daty mogą się rozjechać.
- **Jedno konto każdego typu.** Drugie IKE lub OIPE oznacza 75% podatku od zysku, drugie IKZE
  utratę odliczenia. Limit jest więc w praktyce **per typ = per konto**.

Raport: `docs/research-ike-ikze-oipe.md` na branchu `research/ike-ikze-oipe`.

