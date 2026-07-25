# Prototyp 022 — formularze w skórach glass / aurora

**Pytanie:** jak wyglądają formularze lifehub w wybranych skórach (**glass** i **aurora** z
prototypu [021](021-layout-A-style.html)) — na przykładzie logowania i dodawania sesji wspinaczkowej.

**Artefakt:** [022-formularze.html](022-formularze.html) — `open prototypes/022-formularze.html`
lub `http://localhost:8777/022-formularze.html`. Ekrany: `?v=A|B|C|D`, strzałki ←/→ albo pasek.
Motyw śledzi system; przycisk „◑ motyw" wymusza jasny/ciemny. Formularze read-only (bez mutacji).

| v | ekran | skóra |
|---|---|---|
| A | Logowanie | glass |
| B | Logowanie | aurora |
| C | Nowa sesja | glass |
| D | Nowa sesja | aurora |

## Co jest w środku

- **Logowanie** — zgodne z auth aplikacji: **jedno pole hasła** + „pozostań zalogowany"
  (długa sesja), branding, hint o instalacji PWA. Bez loginu (single-user / krąg zaufany).
- **Nowa sesja wspinaczkowa** — **działający 3-etapowy stepper**, dokładnie werdykt z
  [prototypu 011](011-wprowadzanie-sesji.html):
  1. **Kiedy** — data (domyślnie dziś, dowolna wstecz), dyscyplina (segment Boulder/Lina),
     skala trudności (dropdown; „pamięta ostatni trening").
  2. **Drogi** — lista trudności ze stepperami −/+ (bez metadanych), „Spec." = bez wyceny,
     licznik „Razem przejść" na żywo.
  3. **Metadane** — czas **HH:MM:SS** (3 pola), kalorie, „Szczyt sesji" liczony automatycznie,
     notatka + **histogram-podsumowanie** (jedyny ocalały element z wariantu C w 011).
  Steppery, licznik i histogram są interaktywne (prefill = przykład 14 przejść, szczyt 6).

## Obserwacje do decyzji (HITL)

- **glass** — formanty na mrożonym szkle wyglądają lekko; uwaga na kontrast tekstu na
  kolorowym tle (na razie OK, ale trzeba pilnować przy walidacji/erori i disabled).
- **aurora** — pola w dark mają subtelny, „premium" charakter; w light są blisko czystego SaaS.
  Najłatwiejsza do wyrażenia na PrimeNG/Aura (override tokenów `--p-*`).
- Do rozstrzygnięcia niżej: wygląd **stanów** (focus/error/disabled), maskowanie pola czasu,
  oraz czy „Nowa sesja" to pełny ekran (jak tu) czy arkusz/dialog nad kokpitem.

## Werdykt (2026-07-25)

**Skóra formularzy = `aurora`** (spójnie z decyzją z 021 — aurora jest docelowym stylem UI).
Stepper 3-krokowy siada. Przed wpięciem w realny PrimeNG do dopracowania: stany pól
(focus/error/disabled), maskowanie pola czasu, oraz decyzja pełny-ekran vs arkusz/dialog
dla „Nowej sesji".
