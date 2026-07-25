# Prototyp 020 — ogólny layout / powłoka aplikacji

**Pytanie:** jak ma wyglądać aplikacja lifehub *jako całość* — nawigacja, hierarchia,
tożsamość wizualna — na desktopie i mobile, z motywem light/dark wg systemu. Ma się
wyróżniać, nie być gołym PrimeNG (Aura).

**Artefakt:** [020-layout-aplikacji.html](020-layout-aplikacji.html) — otwórz lokalnie
(`open prototypes/020-layout-aplikacji.html`). Warianty: strzałki ←/→, pasek na dole
albo `?variant=A|B|C`. Motyw **śledzi system**; przycisk „◑ motyw" w pasku nadpisuje
ręcznie (jasny/ciemny) do podglądu bez zmiany ustawień OS. Responsywność: **zmieniaj
szerokość okna** — każdy wariant ma realny breakpoint desktop↔mobile (bez ramki telefonu).

Wszystkie trzy stawiają **kręgosłup celów rocznych** na pierwszym miejscu (serce produktu),
a moduły traktują jako źródła danych. Różnią się *strukturą nawigacji* i *stylem*, nie kolorem.

| Oś | A — Kokpit | B — Dziennik | C — Bento |
|---|---|---|---|
| Nawigacja | lewy sidebar → dolny tab-bar (mobile) | górny pasek linków → menu | pływający launcher „⌘ moduły" |
| Układ treści | pulpit widżetów (grid celów + kart) | jedna kolumna do czytania | siatka bento, kafle różnej wielkości |
| Cele | rząd kart z paskami postępu | proza + inline-metry („jesteś 8 sesji przed tempem") | wielki kafel-ring jako bohater |
| Styl | neutralny SaaS, 1 akcent indygo, ostre 1px linie (Linear/Vercel) | ciepły editorial, serif, papier, 1 akcent atramentowy | ekspresyjny, żywe kolory per moduł, wielkie zaokrąglenia |
| Gęstość | wysoka, „panel kontrolny" | niska, oddech, czytanie | wysoka wizualnie, dużo koloru |

## Werdykt (2026-07-25)

**Wygrywa wariant A — Kokpit** (lewy sidebar → dolny tab-bar na mobile, pulpit widżetów,
cele roczne jako rząd kart na górze). Dalszy dobór stylu graficznego → prototyp 021
(wybrano skórę `aurora`).
