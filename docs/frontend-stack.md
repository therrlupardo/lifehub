# Stack frontendu i narzędzia developerskie lifehub

Doprecyzowanie [wyboru stacku](stack.md) na potrzeby **Etapu 0** (szkielet chodzący).
Ustalone 2026-07-17 w sesji wayfindera przed scaffoldingiem. Ograniczenia wejściowe:
najnowsze wersje zależności, **bez NgRx**, formularze na **Signal Forms**, testy na **Vite/Vitest**,
bogatsza biblioteka komponentów niż Angular Material.

## Wybory

| Warstwa                | Wybór                                                                               | Uzasadnienie / status (mid-2026)                                                                                                                                                                                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework              | **Angular 22** (signals, zoneless)                                                  | Najnowszy; zawodowy stack Mateusza, skille agentowe.                                                                                                                                                                                                                        |
| Formularze             | **Signal Forms** (`@angular/forms/signals`)                                         | **Stabilne od v22** (czerwiec 2026). Type-safe, signal-backed.                                                                                                                                                                                                              |
| Stan aplikacji         | **Natywne signals + serwisy** — **żadnego NgRx**                                    | Świadoma decyzja; minimum machinerii stanu.                                                                                                                                                                                                                                 |
| Dane z API             | **`resource()` / `httpResource()`**                                                 | Stabilne od v22. Zero dodatkowych zależności, idiomatyczne. Bez `@tanstack/query`.                                                                                                                                                                                          |
| Biblioteka komponentów | **PrimeNG**                                                                         | Najbogatsza (80+ komponentów), darmowa, najlepsza dokumentacja → agenci mają masę przykładów. Theming tokenami + most `tailwindcss-primeui` pozwoli dopasować autorski, ciemny wygląd.                                                                                      |
| Style                  | **Tailwind CSS** + tokeny PrimeNG                                                   | Utility-first pod autorskie layouty (prototypy są w pełni autorskie); most `tailwindcss-primeui`.                                                                                                                                                                           |
| Testy jednostkowe      | **Vitest** (web, domain) + **Jest** (NestJS)                                        | Web: Vitest przez natywny builder Angulara `@angular/build:unit-test` (pierwszorzędne wsparcie w Angularze 22 / Nx, bez integracji Analog) — Vite-based, zgodnie z odejściem Angulara od Karmy. Domain: zwykły Vitest przez `@nx/vite`. NestJS (api, scheduler): Jest (domyślny w `@nx/nest`).                            |
| Testy E2E              | **Playwright**                                                                      | Domyślny E2E w Nx.                                                                                                                                                                                                                                                          |
| Monorepo               | **Nx** (najnowszy), **pnpm**                                                        | Per [stack.md](stack.md): `apps/` (Angular, NestJS, scheduler) + wspólne biblioteki typów.                                                                                                                                                                                  |
| Lint / format          | **ESLint** (`angular-eslint`) + **Prettier**                                        | Bramka jakości w CI.                                                                                                                                                                                                                                                        |
| CI                     | **GitHub Actions** — `nx affected` → lint + test + build + typecheck + format:check | Bramka jakości na każdy push/PR (bez Nx Cloud). Osobno od pipeline'u obrazów GHCR i deployu na Pi (issues #5–#7).                                                                                                                                                           |

## Odrzucone alternatywy (biblioteka komponentów)

- **Taiga UI** — najbardziej „Angular-22-native" (signals/zoneless), ładne domyślki, ale mniejsza
  społeczność i uboższa dokumentacja → mniej przykładów dla agentów.
- **Spartan UI + Tailwind** — headless (CDK + Tailwind, komponenty kopiowane do repo), idealne pod
  autorski wygląd, ale **najmniej „bogata"** opcja — wbrew wymaganiu bogatszej biblioteki.
- **NG-ZORRO** — Ant Design, gęsty styl admin/back-office; nietrafiony pod osobistą, mobilną PWA.
- **Angular Material** — świadomie wykluczony przez Mateusza (za ubogi).

## Uwagi

- **Prototypy** (`prototypes/*.html`) traktujemy **funkcjonalnie, nie UI-owo** — ostateczny wygląd
  dopracujemy dopiero przy pracy nad frontami modułów. Ciemna paleta z prototypów jest wskazówką,
  nie zobowiązaniem.
- Package manager **pnpm** aktywowany przez `corepack` (Node 24).
