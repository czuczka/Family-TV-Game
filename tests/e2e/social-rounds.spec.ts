import { expect, test, type Page } from '@playwright/test';
import { collectErrors, openSetup, waitSettled } from './helpers';

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    vertical: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }));
  expect(overflow).toEqual({ horizontal: false, vertical: false });
}

test('a scored three-team evening of survey, bidding and family-vote rounds', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await openSetup(page, {
    games: ['Mit mondana a többség?', 'Ki tud többet?', 'Kire illik leginkább?'],
    rounds: 5,
  });
  await page.getByRole('button', { name: /^Csapatok/ }).click();
  await page.getByRole('button', { name: '+ Új csapat' }).click();
  await page.getByLabel('3. csapat neve').fill('Nagyik');
  await page.getByRole('checkbox', { name: /Pontozás bekapcsolása/ }).check();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  const screen = page.locator('.game-screen');
  const strip = page.getByLabel('Pontállás');
  await expect(strip).toContainText('Nagyik 0');

  for (let round = 1; round <= 5; round += 1) {
    await page.getByRole('button', { name: 'Kezdődhet' }).click();
    const gameId = await screen.getAttribute('data-game-id');
    const before = await strip.textContent();

    if (gameId === 'survey') {
      // Nothing from the board is visible, and the guess box offers no suggestions.
      await expect(page.getByLabel('Rejtett válasz').first()).toBeVisible();
      await expect(page.locator('datalist')).toHaveCount(0);
      const input = page.getByLabel('Elhangzott tipp');
      await expect(input).toHaveAttribute('autocomplete', 'off');
      await input.fill('ez biztosan nincs a táblán');
      await page.getByRole('button', { name: 'Ellenőrzés' }).click();
      await page.getByRole('button', { name: '✗ Hiba' }).click();
      await expect(page.getByLabel('Hibák: 1 / 3')).toBeVisible();
      await page.getByRole('button', { name: 'Mutasd az összeset!' }).click();
      await expect(page.locator('.survey-slot.is-missed').first()).toBeVisible();
      await page.getByRole('button', { name: 'Pontozás' }).click();
      await page
        .getByRole('group', { name: 'Nagyik' })
        .getByRole('button', { name: '+50' })
        .click();
      await expect(strip).not.toHaveText(before ?? '');
    } else if (gameId === 'auction') {
      await expect(page.getByRole('list', { name: 'Licitálók' }).locator('li')).toHaveCount(3);
      await page.getByRole('button', { name: /^Licit: / }).click();
      await page.getByRole('button', { name: 'Passz' }).click();
      await page.getByRole('button', { name: 'Passz' }).click();
      await page.getByRole('button', { name: 'Indulhat az idő!' }).click();
      await expect(page.getByRole('timer')).toBeVisible();
      await page.keyboard.press('Space');
      await expect(page.locator('.auction-counter strong')).toHaveText('1');
      await page.getByRole('button', { name: 'Teljesítve!' }).click();
      await expect(page.getByRole('heading', { name: 'Sikerült!' })).toBeVisible();
      await page.getByRole('button', { name: 'Pontozás' }).click();
      await page.getByRole('button', { name: /\+100 sikeres vállalás/ }).click();
      await page.getByRole('button', { name: 'Utolsó pont visszavonása' }).click();
      await expect(strip).toHaveText(before ?? '');
    } else {
      await waitSettled(page);
      await page.keyboard.press('Space');
      await page.getByRole('button', { name: 'Mindenki mutatott' }).click();
      await expect(page.getByRole('button', { name: 'Pontozás' })).toHaveCount(0);
      await page.getByLabel('Kire mutattak a legtöbben?').fill('Papa');
      await page.getByRole('button', { name: 'Felírás' }).click();
      await expect(page.getByText('A többség szerint: Papa')).toBeVisible();
      await expect(strip).toHaveText(before ?? '');
    }
    await page.getByRole('button', { name: round === 5 ? 'Eredmények' : 'Következő kör' }).click();
  }

  await expect(page.getByRole('heading', { name: 'Szép játék volt!' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Generációk csatája alternates eras and individual setup fits the TV', async ({ page }) => {
  const errors = collectErrors(page);
  await openSetup(page, { games: ['Generációk csatája'], rounds: 5 });
  await page.getByRole('button', { name: /^Egyéni/ }).click();
  await page.getByRole('button', { name: '+ Új játékos' }).click();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  const eras: string[] = [];
  for (let round = 1; round <= 5; round += 1) {
    await page.getByRole('button', { name: 'Kezdődhet' }).click();
    const badge = page.locator('.era-badge');
    eras.push((await badge.getAttribute('class'))!.replace(/.*is-/, ''));
    await expect(page.locator('.round-panel.is-revealed')).toHaveCount(0);
    await page.getByRole('button', { name: 'Megoldás' }).click();
    await expect(page.locator('.round-panel.is-revealed')).toBeVisible();
    await page.getByRole('button', { name: round === 5 ? 'Eredmények' : 'Következő kör' }).click();
  }
  expect(eras.slice(0, 2).sort()).toEqual(['modern', 'retro']);
  expect(eras).toContain('shared');
  expect(errors).toEqual([]);
});
