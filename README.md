# A Nagy Családi Vetélkedő

Magyar nyelvű, egyetlen eszközön játszható, tévés családi vetélkedő. A projekt jelenleg az
**6. mérföldkőnél** tart: mind a 11 minijáték játszható vegyes, 5–20 körös játékban vagy szabad
játékban, hangokkal, beállításokkal és biztonságos folytatással, és a család saját kérdéseket és
fotókat is hozzáadhat.

## Jelenlegi játékmenet

- Választható játékok, nehézség (Gyerek / Családi / Felnőtt) és hossz (5, 10, 15 vagy 20 kör),
  vagy szabad játék, ahol minden kör előtt a műsorvezető választ játékot.
- Opcionális `Generációk` téma: csak a régi és új korszakokhoz kötődő kérdések.
- Vegyes, ismétlés nélküli körök; ugyanaz a játék lehetőleg nem jön kétszer egymás után. Ha kevés a
  kérdés, a beállítás rövidebb játékot ajánl fel.
- Figyeltél?: időzített megfigyelés, a kép teljesen eltűnik a kérdés előtt; szünetben takarva marad.
- Rakd sorrendbe!: kattintásos sorba rendezés visszavonással és újrakezdéssel.
- Több vagy kevesebb?: két elem összehasonlítása, „Ugyanannyi” lehetőséggel.
- Igaz vagy kamu?: állítás, magyarázat és forrás a megfejtésnél.
- Képbeszéd: emojikból álló képes rejtvény mesékkel, szólásokkal, dalokkal; kérhető segítség.
- Mire való ez?: ismeretlen tárgy rajza, kérhető segítség, a megfejtésnél használat közben.
- Pixeltipp: fokozatos pixelesítés és opcionális tippmező.
- Ha egy kép nem töltődik be, semleges üzenet jelenik meg, és a kör egy gombbal kihagyható.
- Minden kör játszható tisztán szóban; a képernyős jelölés opcionális.
- Mit mondana a többség?, Ki tud többet?, Kire illik leginkább?, Generációk csatája: válaszfal,
  licitálás, közös mutogatás és korszakos kérdések.
- Közös játék pontok nélkül, 2–4 csapat vagy 2–8 játékos opcionális kézi pontozással.
- Szünet, körkihagyás, kilépési megerősítés, 25/50/100 pontos díjazás és visszavonás.
- Automatikus helyi mentés; frissítés után a játék bármelyik lépésnél szüneteltetve folytatható.
- Beállítások: hangeffektek és hangerő, kevesebb mozgás, erősebb kontraszt, teljes képernyő,
  játékválasztó forgó, opcionális magyar felolvasás (ha van magyar hang a gépen). A böngésző
  megjegyzi őket.
- A hangeffekteket a játék futás közben állítja elő (Web Audio), hangfájlok nélkül; csak az első
  kattintás vagy billentyű után szólalnak meg.
- A játékhoz csak egy TV-re kötött böngésző kell; a család szóban tippel.
- Saját kérdések: JSON kérdéscsomag betöltése ellenőrzéssel és előnézettel, csomagok ki- és
  bekapcsolása, exportálás, sablon minden játékhoz, semleges családi példacsomag, helyi családi
  fotótár. Minden adat csak a böngészőben marad. Leírás: [docs/sajat-kerdesek.md](docs/sajat-kerdesek.md).

Billentyűzet játék közben:

- `Szóköz` – az adott képernyő fő művelete (kezdés, élesítés, kérdés, megoldás, tovább)
- `Esc` – szünet vagy folytatás; nyitott kilépési ablak bezárása
- `M` – hang némítása vagy visszakapcsolása
- `F` – teljes képernyő be/ki (ha a böngésző támogatja)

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
egyben futtatja; a Playwright teszt külön parancs marad. Tömör kimenethez: `node scripts/check.mjs`
(`--e2e` kapcsolóval a Playwright tesztekkel együtt).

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
src/components/          közös kör-komponensek (válaszkártyák, visszaszámlálás, sorrend, panel)
src/content/             tartalmi sémák, betöltés, katalógus és fejlesztői csomagok
src/engine/              seeded vegyes ütemezés, időzítő, session reducer és pontozás
src/games/               a 11 minijáték nyilvántartása és köreik megjelenítése
src/content/templates/   letölthető sablon és családi példacsomag
src/services/            mentés, beállítások, saját csomagok, fotótár, hang, felolvasás
docs/                    családoknak szóló leírás a saját kérdésekhez
src/styles/              design tokenek, TV-first elrendezés és party-show téma (theme.css)
tests/unit/              unit- és React komponens-tesztek
public/assets/pixel/     eredeti, helyi Pixeltipp SVG-k
public/assets/memory/    eredeti, helyi Figyeltél? jelenetek (SVG)
public/assets/object/    eredeti, helyi Mire való ez? tárgyrajzok (SVG)
tests/e2e/               Playwright tesztek (teljes játékok, folytatás, beállítások, TV-méretek)
```

Betűtípusok: Lilita One és Nunito (SIL Open Font License 1.1), helyben csomagolva a
`@fontsource/lilita-one` és `@fontsource-variable/nunito` npm-csomagokból; a játék futás közben
nem tölt le semmit az internetről.

A Vite `base: './'` beállítása és a `resolveAssetPath` segédfüggvény alkönyvtárba telepített
statikus builddel is kompatibilis eszközútvonalakat ad. A részletes termékterv a [PLAN.md](PLAN.md),
a végrehajtási sorrend a [MILESTONES.md](MILESTONES.md), az aktuális állapot és valóban lefuttatott
ellenőrzések pedig a [PROGRESS.md](PROGRESS.md) fájlban találhatók.
