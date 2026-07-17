---
id: 004
title: Research — co realnie da się wyciągnąć ze Stravy (i czy Garmin jest potrzebny)
type: research
status: closed
assignee: mateusz.buchajewicz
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

## Odpowiedź

Pełny raport: [docs/research-strava-garmin.md](../../docs/research-strava-garmin.md). Gist:

**Strava wystarczy — dla aktywności.** Założenie mapy potwierdzone: czas, kalorie i tętno z Garmina
przechodzą do Stravy i są dostępne przez API (`sport_type` zawiera `RockClimbing` i `Soccer`;
kalorie tylko z `GET /activities/{id}`, nie z listy). Wellness (sen, HRV, Body Battery) do Stravy
**nie trafia wcale** — ale żaden moduł go dziś nie potrzebuje.

Koszt:

- **Subskrypcja Strava jest wymagana do utworzenia aplikacji API** — do zweryfikowania na koncie
  Mateusza (wygraduowane do ticketu 014). Jeśli subskrypcji nie ma, to koszt większy niż Bend.
- **Backend z trwałym stanem jest wymuszony**: refresh tokeny rotują przy każdym odświeżeniu
  (access token żyje 6 h) i muszą być zapisywane. Wsad do ticketu 008 (stack).
- OAuth działa bez publicznego HTTPS (`localhost` whitelisted); limity (100 read/15 min,
  1000/dzień) pomijalne poza jednorazowym backfillem detali (~3–4 dni przy tysiącach aktywności);
  single-player mode w ToS obejmuje aplikację osobistą z definicji.
- **Webhooki istnieją** (wymagają publicznego callbacku <2 s; Cloudflare Tunnel powinien działać,
  bywa że WAF blokuje walidacyjny GET), ale **polling cronem to pełnoprawny plan B** przy jednym
  użytkowniku.
- **Historia**: cała do zaciągnięcia paginacją; alternatywnie ręczny bulk export ZIP.

**Garmin bezpośrednio: oficjalnie nieosiągalny** (program tylko B2B). Nieoficjalne
python-garminconnect działa, ale łamie ToS i Garmin okresowo je psuje — tylko jako ewentualny
opcjonalny dodatek na wellness, nigdy jako fundament.
