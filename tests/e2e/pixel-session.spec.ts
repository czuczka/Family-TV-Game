import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openSetup } from './helpers';

const answers = ['Ananász', 'Hőlégballon', 'Bagoly', 'Világítótorony', 'Kerékpár', 'Napraforgó'];

test('a family can complete a five-round scored Pixeltipp session', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await openSetup(page, { games: ['Pixeltipp'], rounds: 5 });
  await page.getByRole('button', { name: /^Csapatok/ }).click();
  await page.getByRole('checkbox', { name: /Pontozás bekapcsolása/ }).check();
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  const revealedAnswers = new Set<string>();
  for (let round = 1; round <= 5; round += 1) {
    await expect(page.getByLabel(`${round}. kör az 5-ből`)).toBeVisible();
    if (round === 1) {
      await page.keyboard.press('Space');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'A játék szünetel' })).toBeVisible();
      await page.keyboard.press('Space');
      await page.getByRole('button', { name: 'Élesebben' }).click();
      await expect(page.getByText('2 / 6')).toBeVisible();
    } else {
      await page.getByRole('button', { name: 'Kezdődhet' }).click();
    }

    for (const answer of answers)
      await expect(page.getByText(answer, { exact: true })).toHaveCount(0);

    if (round === 1) {
      await page.getByRole('textbox', { name: /Írjátok be a tippet/ }).fill('teljesen rossz');
      await page.getByRole('button', { name: 'Tipp' }).click();
      await expect(page.getByRole('status')).toContainText('Ez még nem talált');
      for (const answer of answers)
        await expect(page.getByText(answer, { exact: true })).toHaveCount(0);
    }

    await page.getByRole('button', { name: 'Megoldás' }).click();
    const canvasLabel = await page.getByRole('img').getAttribute('aria-label');
    expect(canvasLabel).toMatch(/^A megfejtés: /);
    revealedAnswers.add(canvasLabel!.replace('A megfejtés: ', ''));

    await page.getByRole('button', { name: 'Pontozás' }).click();
    await page.getByRole('button', { name: '+100' }).first().click();
    await page.getByRole('button', { name: round === 5 ? 'Eredmények' : 'Következő kör' }).click();
  }

  await expect(page.getByRole('heading', { name: 'Szép játék volt!' })).toBeVisible();
  await expect(page.getByText('500', { exact: true })).toBeVisible();
  expect(revealedAnswers.size).toBe(5);
  expect(errors).toEqual([]);
});

test('a refreshed active session can be resumed in a paused state', async ({ page }) => {
  await openSetup(page, { games: ['Pixeltipp'], rounds: 5 });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();
  await page.reload();

  await page.getByRole('button', { name: 'Folytatás' }).click();
  const pauseDialog = page.getByRole('dialog', { name: 'A játék szünetel' });
  await expect(pauseDialog).toBeVisible();
  await pauseDialog.getByRole('button', { name: 'Folytatás' }).click();
  await expect(page.getByRole('button', { name: 'Megoldás' })).toBeVisible();
});

test('a similar typed answer is accepted and reveals the solution', async ({ page }) => {
  const similarGuesses: Record<string, string> = {
    'pixel-ananasz': 'ananaz',
    'pixel-holegballon': 'holeg balon',
    'pixel-bagoly': 'bagoj',
    'pixel-vilagitotorony': 'vilagitotoron',
    'pixel-kerekpar': 'kerekpar',
    'pixel-napraforgo': 'napraforgo',
    'pixel-esernyo': 'esernyo',
    'pixel-teknos': 'teknos',
    'pixel-gitar': 'gitar',
    'pixel-szelmalom': 'szelmalom',
    'pixel-sun': 'sundiszno',
    'pixel-kaktusz': 'kaktus',
  };
  // Every other prompt is guessed with its answer typed without accents.
  const pack = JSON.parse(
    readFileSync('src/content/packs/pixel-development-pack.json', 'utf8'),
  ) as { questions: { id: string; answerHu: string }[] };
  for (const { id, answerHu } of pack.questions) {
    similarGuesses[id] ??= answerHu
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  await openSetup(page, { games: ['Pixeltipp'], rounds: 5 });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();

  const questionId = await page.evaluate(() => {
    const serialized = localStorage.getItem('csaladi-vetelkedo.session.v1');
    if (!serialized) throw new Error('A teszt session mentése hiányzik.');
    return (JSON.parse(serialized) as { schedule: string[] }).schedule[0];
  });
  await page.getByRole('textbox', { name: /Írjátok be a tippet/ }).fill(similarGuesses[questionId]);
  await page.getByRole('button', { name: 'Tipp' }).click();

  await expect(page.getByText('A megfejtés', { exact: true })).toBeVisible();
  await expect(page.getByText(/Elfogadott tipp:/)).toBeVisible();
  await expect(page.getByRole('img')).toHaveAccessibleName(/^A megfejtés: /);
});
