# Saját kérdések készítése

Ez a leírás azoknak szól, akik a saját családjukra szabott kérdéseket szeretnének a játékba tenni.
Programozni nem kell: egy szövegfájlt (JSON) kell szerkeszteni, majd betölteni a játékba.

## Gyors kezdés (5 perc)

1. A kezdőképernyőn válasszátok a **Saját kérdések** gombot.
2. **Példacsomag hozzáadása**: egy kattintással bekerül egy semleges családi csomag (szavazós,
   licites és „Mit mondana a többség?” kérdések). Rögtön játszható, nevek és személyes adatok
   nélkül.
3. **Sablon letöltése**: a `sablon-csomag.json` fájlban mind a 11 játékhoz van egy működő példa.
4. Nyissátok meg a fájlt egy egyszerű szövegszerkesztőben (Jegyzettömb, TextEdit, VS Code).
   Írjátok át a csomag `id`-ját és `titleHu` címét, a kérdéseket pedig a saját családotokra.
   A felesleges példákat töröljétek.
5. **Csomag betöltése**: válasszátok ki a fájlt. A játék ellenőrzi, és előnézetet mutat
   (hány kérdés van játékonként és nehézségenként). A **Hozzáadás** gombbal kerül be.
6. A **Csomagok** listában bármelyik csomag ki- és bekapcsolható. Csak a bekapcsolt csomagok
   kérdései kerülnek új játékba.

Egy már betöltött csomag **Exportálás** gombbal visszatölthető fájlba; ezt szerkesztve és újra
betöltve a régi változat helyére kerül (azonos `id` esetén a gomb felirata **Csere**).

## A csomag felépítése

```json
{
  "schemaVersion": 1,
  "id": "kovacs-csalad",
  "titleHu": "A Kovács család kérdései",
  "questions": [],
  "assets": []
}
```

- `schemaVersion`: mindig `1`.
- `id`: a csomag azonosítója. Csak kisbetű, szám, pont, `_` és `-` lehet benne (ékezet és szóköz
  nem). Ez a szabály minden `id`-ra érvényes.
- `titleHu`: a csomag neve, ahogy a listában látszik.
- `questions`: a kérdések listája (legalább 1, legfeljebb 500).
- `assets`: a képek listája (lásd lent). Ha nincs kép, maradjon `[]`.

A fájl legfeljebb 1 MB lehet.

### Minden kérdésben kötelező

| Mező         | Jelentés                                                                              |
| ------------ | ------------------------------------------------------------------------------------- |
| `id`         | Egyedi azonosító. Más csomagban sem szerepelhet ugyanez.                              |
| `gameId`     | Melyik játék: lásd a táblázatot lent.                                                 |
| `promptHu`   | A kör rövid felszólítása (pl. „Kire illik leginkább?”).                               |
| `difficulty` | `easy` (könnyű), `medium` (közepes) vagy `hard` (nehéz).                              |
| `tags`       | Címkék listája, lehet üres: `[]`. A `generations` címke a Generációk témához sorolja. |

Nem kötelező: `explanationHu` (magyarázat a megoldás után), `sources` (forrás webcímek).

### Játékonkénti mezők

| Játék                  | `gameId`      | Fő mezők                                                                                                    |
| ---------------------- | ------------- | ----------------------------------------------------------------------------------------------------------- |
| Figyeltél?             | `memory`      | `sceneAssetId`, `observeSeconds` (5–120), `questionHu`, `options` (2–4), `correctOptionId`                  |
| Rakd sorrendbe!        | `sort`        | `items` (3–5, mindegyiknek `value` szám), `direction` (`ascending`/`descending`), `unitHu`                  |
| Több vagy kevesebb?    | `compare`     | `left`, `right` (`value` számmal), `relation` (`left`/`right`/`equal`), `allowEqual`, `unitHu`              |
| Mit mondana a többség? | `survey`      | `answers` (3–6: `labelHu`, `aliasesHu`, `points`), `dataKind`: `curated`                                    |
| Képbeszéd              | `rebus`       | `clues` (emoji `symbol` + `labelHu`), `answerHu`, `aliasesHu`, `hintHu`                                     |
| Igaz vagy kamu?        | `truth`       | `claimHu`, `isTrue` (`true`/`false`)                                                                        |
| Mire való ez?          | `object`      | `objectAssetId`, `answerHu`, `aliasesHu`, `hintHu`, nem kötelező `options`                                  |
| Ki tud többet?         | `auction`     | `categoryHu`, `seconds` (10–180), `minBid`, `maxBid`, `examplesHu`                                          |
| Kire illik leginkább?  | `family_vote` | `scenarioHu`, nem kötelező `followUpHu`                                                                     |
| Generációk csatája     | `generations` | `era` (`retro`/`modern`/`shared`), `format` (`identify`/`explain`), `clueHu` vagy `clueAssetId`, `answerHu` |
| Pixeltipp              | `pixel`       | `imageAssetId`, `answerHu`, `aliasesHu`, `categoryHu`                                                       |

A sablonfájlban mindegyikre van kitöltött példa; a legegyszerűbb abból másolni.

Tippek:

- `aliasesHu`: a válasz más elfogadható alakjai (pl. „cipőhúzó”). A kis- és nagybetű, az ékezet
  és a szóközök nem számítanak.
- `survey`: ha nincs valódi felmérésetek, maradjon `"dataKind": "curated"`; a játék kiírja, hogy
  „Játékhoz összeállított válaszok”. A pontok játékpontok, nem százalékok.
- `compare`: a `relation`-nek egyeznie kell a két `value` összehasonlításával; egyenlőség
  (`equal`) csak `"allowEqual": true` mellett adható meg.
- Ne írjatok olyan „tényt” valakiről, ami nem igaz vagy nem tudjátok biztosan; a
  `family_vote` és `auction` kérdések véleményre, emlékekre építenek, ezek a legbiztonságosabbak.

## Képek

Minden képet az `assets` listában kell felvenni, és a kérdés az `id`-jával hivatkozik rá:

```json
"assets": [
  { "id": "nagyi-kert", "path": "foto:nagyi-kert", "altHu": "Kerti fotó" }
]
```

- `altHu`: rövid leírás a képről. Ne árulja el a megfejtést!
- `path` kétféle lehet:
  - `assets/...`: a játékba beépített képek (a sablon ezeket használja);
  - `foto:<azonosító>`: a **Családi fotók** tárba feltöltött saját kép.

### Családi fotók

A **Saját kérdések** képernyőn a **Fotók hozzáadása** gombbal JPG, PNG vagy WebP képek tölthetők
be (egyenként legfeljebb 5 MB, összesen legfeljebb 100). Minden fotó kap egy azonosítót a
fájlnévből (pl. `Nagyi kertje.jpg` → `foto:nagyi-kertje`); ezt kell a csomagba írni.

Adatvédelem és korlátok:

- A fotók **csak ebben a böngészőben, ezen a gépen** tárolódnak (IndexedDB), sehová nem kerülnek
  fel. Ha a böngésző nem engedi a tartós tárolást (pl. privát ablak), a képernyő ezt kiírja, és a
  fotók az oldal bezárásakor elvesznek.
- Az **exportált csomag a fotókat nem tartalmazza**, csak a `foto:` hivatkozásokat. Másik gépen
  a fotókat ugyanazzal a fájlnévvel újra fel kell tölteni.
- Ha egy hivatkozott fotó hiányzik, a csomag betöltésekor figyelmeztetés jelenik meg; játék
  közben a kép helyén üzenet látszik, és a kör kihagyható.
- A böngésző adatainak törlése a fotókat és a saját csomagokat is törli. Érdemes a csomagokat
  exportálni, a fotókat pedig az eredeti helyükön megtartani.

## Gyakori hibaüzenetek

| Üzenet                                  | Teendő                                                         |
| --------------------------------------- | -------------------------------------------------------------- |
| „A fájl nem érvényes JSON (3. sor …)”   | Hiányzó vagy felesleges vessző, idézőjel a jelzett hely körül. |
| „… sémaverzióval készült”               | Írjátok át: `"schemaVersion": 1`.                              |
| „… kérdésazonosító már szerepel itt: …” | Adjatok a kérdésnek másik, egyedi `id`-t.                      |
| „… azonosító egy beépített csomagé”     | A csomag `id`-ja legyen saját (pl. a család neve).             |
| „ismeretlen eszközazonosító”            | A kérdés olyan képre hivatkozik, ami nincs az `assets` között. |
| „biztonságos, relatív helyi útvonal …”  | Webcím (`https://…`) nem lehet kép; használjatok `foto:`-t.    |

Hibás fájl betöltése soha nem rontja el a meglévő kérdéseket: a játék csak hibátlan csomagot
ment el.
