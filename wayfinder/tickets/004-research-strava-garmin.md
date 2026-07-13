---
id: 004
title: Research — co realnie da się wyciągnąć ze Stravy (i czy Garmin jest potrzebny)
type: research
status: open
assignee:
blocked_by: []
---

## Pytanie

Założenie roboczo przyjęte przy wytyczaniu mapy: **Garmin wypycha aktywności do Stravy, więc czytamy
ze Stravy i Garmina nie dotykamy.** Trzeba je potwierdzić albo obalić, zanim zbudujemy na nim model
treningów.

Do zbadania (AFK, wynik jako dokument w `docs/`):

- **Strava API**: model uwierzytelnienia (OAuth, tokeny odświeżane — jak to działa w apce
  self-hostowanej bez publicznego HTTPS w momencie autoryzacji?), limity zapytań (dzienne/15-min),
  warunki użycia dla aplikacji osobistej.
- Jakie **pola aktywności** są dostępne: typ sportu, czas, dystans, kalorie, tętno, splity. Co
  konkretnie przychodzi dla aktywności typu *Rock Climbing* i *Soccer* z Garmina — czy kalorie i czas
  faktycznie tam są (bo to one mają dopiąć się do ręcznej sesji wspinaczkowej)?
- **Webhooki** vs odpytywanie cykliczne: czy Strava potrafi wołać do nas, gdy pojawi się nowa
  aktywność, i czy to ma sens przy self-hoście za tunelem?
- **Historia**: czy da się jednorazowo zaciągnąć wszystkie dotychczasowe aktywności (i ile ich jest)?
- **Garmin**: czy dostęp do Garmin Connect Developer Program jest w ogóle osiągalny dla projektu
  hobbystycznego, i co dałby ponad Stravę (np. sen, HRV, Body Battery)? Alternatywnie: eksport FIT/TCX
  ręcznie.
- Czy istnieje **droga bez API** (eksport archiwum Stravy, pliki GPX/FIT) wystarczająca dla jednego
  użytkownika.

Wniosek ma odpowiadać na jedno pytanie: **czy Strava wystarczy, i jakim kosztem.**
