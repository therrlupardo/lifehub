# Prototyp 021 — layout A w różnych stylach graficznych

**Pytanie:** Mateusz wybrał **layout A** (sidebar → dolny tab-bar, pulpit widżetów) z prototypu
[020](020-layout-aplikacji.html). Teraz: jaka **skóra graficzna**? Ten sam układ, wymienna estetyka.

**Artefakt:** [021-layout-A-style.html](021-layout-A-style.html) — `open prototypes/021-layout-A-style.html`
lub `http://localhost:8777/021-layout-A-style.html`. Struktura stała, zmienia się tylko styl.
Przełączanie: `?style=clean|glass|neu|brut|aurora`, strzałki ←/→ albo pasek na dole.
Motyw śledzi system; przycisk „◑ motyw" wymusza jasny/ciemny. Wszystkie skóry mają wersję light i dark.

| styl | opis | wrażenie |
|---|---|---|
| **clean** | kotwica z 020 — neutralne szarości, 1px linie, indygo | chłodny, „zawodowy SaaS" (Linear/Vercel) |
| **glass** | mrożone szkło (`backdrop-filter`) na kolorowym gradiencie aurory | lekki, przestrzenny, żywy — nowoczesny |
| **neu** | neumorfizm, wytłaczane kształty, mono-tło, miękkie cienie | delikatny, dotykowy; ryzyko niskiego kontrastu |
| **brut** | neo-brutalizm: grube czarne obwódki, twarde cienie 5px, wersaliki, pomarańcz | surowy, odważny, „nie-korpo" |
| **aurora** | dev-tool premium: prawie-czarne tło + neonowe poświaty, subtelne szkło | elegancki, dopracowany (najlepszy w dark) |

## Kompatybilność ze stackiem (ważne przy wyborze)

Docelowo UI stoi na **PrimeNG v22 / Aura** (tokeny `--p-*`). Skóra powinna dać się wyrazić jako
prz-motyw Aury + trochę CSS:
- **clean / aurora** — najbliżej Aury, praktycznie override tokenów; najniższy koszt.
- **glass** — wykonalne (translucencja + `backdrop-filter` na powierzchniach), ale komponenty
  PrimeNG (dropdowny, dialogi) trzeba doszlifować, żeby nie „wypadały" z konwencji.
- **neu** — najdroższe: neumorfizm walczy z domyślnymi cieniami/borderami komponentów.
- **brut** — wykonalne, ale wymaga nadpisania niemal każdego bordera/cienia PrimeNG.

## Werdykt (2026-07-25)

**Wygrywa `aurora`** (dev-tool premium: prawie-czarne tło + neonowe poświaty, subtelne szkło).
Rozważany był też `glass`, ale aurora wygrała — dodatkowy argument: najtaniej wyrazić na
PrimeNG/Aura (głównie override tokenów `--p-*`), najlepsza w dark. **Layout = wariant A**
(sidebar → dolny tab-bar) z prototypu 020. To jest docelowa tożsamość UI lifehub.
