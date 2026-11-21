# A Nagy Családi Vetélkedő

Magyar nyelvű, egyetlen eszközön játszható, tévés családi vetélkedő. A projekt jelenleg a
**0. mérföldkőnél** tart: a fejlesztési alapok, a TV-képernyőre tervezett kezdőképernyő, a
tartalmi sémák és a tesztkörnyezet kész. Játszható fordulók szándékosan még nincsenek; ezek a
későbbi mérföldkövek részei.

## Követelmények

- Node.js 20.19 vagy újabb
- npm 10.9 vagy újabb ajánlott
- Chromium a böngészős tesztekhez (`npx playwright install chromium`)

## Telepítés

Meglévő lockfile-lal, reprodukálhatóan:

```bash
npm ci
```

Ha a lockfile-t szándékosan frissíted:

```bash
npm install
```

## Fejlesztés

```bash
npm run dev
```

A Vite kiírja a helyi címet (alapesetben `http://localhost:5173`).

## Ellenőrzés

```bash
npm run format:check
npm run lint
npm run test
npm run build
npm run test:e2e
```

Az E2E teszt a már elkészített `dist/` mappát szolgálja ki, ezért előtte futtasd az
`npm run build` parancsot. A `npm run check` a formázást, lintet, unit teszteket és buildet
egyben futtatja; a Playwright teszt külön parancs marad.

## Hasznos parancsok

- `npm run dev` – fejlesztői szerver
- `npm run test` – Vitest unit- és komponens-tesztek
- `npm run test:watch` – Vitest figyelő módban
- `npm run test:e2e` – Playwright smoke teszt 1280×720 és 1920×1080 felbontáson
- `npm run build` – típusellenőrzés és statikus production build a `dist/` mappába
- `npm run preview` – a production build helyi előnézete
- `npm run lint` – típusinformációt használó ESLint
- `npm run format` – Prettier formázás

## Szerkezet

```text
src/app/                 alkalmazásváz és képernyők
src/content/             tartalmi sémák, betöltés és fixture csomag
src/games/               a 11 minijáték nyilvántartási váza
src/services/            böngésző- és eszközszolgáltatások
src/styles/              design tokenek és TV-first elrendezés
tests/unit/              unit- és React komponens-tesztek
tests/e2e/               Playwright smoke tesztek
```

A Vite `base: './'` beállítása és a `resolveAssetPath` segédfüggvény alkönyvtárba telepített
statikus builddel is kompatibilis eszközútvonalakat ad. A részletes termékterv a [PLAN.md](PLAN.md),
az aktuális állapot és valóban lefuttatott ellenőrzések a [PROGRESS.md](PROGRESS.md) fájlban
találhatók.
