import { expect, test } from '@playwright/test';
import { collectErrors, finishChallengeVerbally, openSetup } from './helpers';

test('all eleven games can be completed in one mixed, purely verbal session', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await openSetup(page, { rounds: 15 });
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  const screen = page.locator('.game-screen');
  const seen = new Set<string>();
  for (let round = 1; round <= 15; round += 1) {
    await expect(page.getByLabel(`${round}. kör a 15-ből`)).toBeVisible();
    await page.getByRole('button', { name: 'Kezdődhet' }).click();
    await expect(screen).toHaveAttribute('data-phase', 'challenge');
    const gameId = (await screen.getAttribute('data-game-id'))!;
    seen.add(gameId);

    // Nothing from the solution may be on screen during any challenge step.
    const noLeak = async () => {
      await expect(page.locator('.round-panel.is-revealed')).toHaveCount(0);
      await expect(page.locator('.choice-badge, .compare-value, .order-solution')).toHaveCount(0);
      await expect(
        page.locator('.reveal-explanation, .source-list, .accepted-answers, .hint-card'),
      ).toHaveCount(0);
    };
    await noLeak();

    if (gameId === 'memory') {
      await expect(page.getByTestId('memory-scene').getByRole('img')).toBeVisible();
      await expect(page.locator('.choice-card')).toHaveCount(0);
      await page.getByRole('button', { name: 'Jöhet a kérdés' }).click();
      await expect(page.getByTestId('memory-scene')).toHaveCount(0);
      await expect(page.locator('.choice-card').first()).toBeVisible();
      await noLeak();
    }

    // Kids answer out loud: the host ends each challenge without any on-screen selection.
    await finishChallengeVerbally(page, gameId);
    await expect(page.locator('.round-panel.is-revealed')).toBeVisible();
    await page.getByRole('button', { name: round === 15 ? 'Eredmények' : 'Következő kör' }).click();
  }

  await expect(page.getByRole('heading', { name: 'Szép játék volt!' })).toBeVisible();
  await expect(page.getByText('15 kört játszottatok végig együtt.')).toBeVisible();
  expect([...seen].sort()).toEqual([
    'auction',
    'compare',
    'family_vote',
    'generations',
    'memory',
    'object',
    'pixel',
    'rebus',
    'sort',
    'survey',
    'truth',
  ]);
  expect(errors).toEqual([]);
});

test('on-screen answers can be marked for ordering, comparison and truth rounds', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openSetup(page, {
    games: ['Rakd sorrendbe!', 'Több vagy kevesebb?', 'Igaz vagy kamu?'],
    rounds: 5,
  });
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  const screen = page.locator('.game-screen');
  for (let round = 1; round <= 5; round += 1) {
    await page.getByRole('button', { name: 'Kezdődhet' }).click();
    const gameId = await screen.getAttribute('data-game-id');

    if (gameId === 'sort') {
      const cards = page.locator('.order-card');
      const count = await cards.count();
      await cards.first().click();
      await page.getByRole('button', { name: 'Visszavonás' }).click();
      await expect(page.locator('.order-card.is-picked')).toHaveCount(0);
      for (let index = 0; index < count; index += 1) await cards.nth(index).click();
      await expect(page.locator('.order-slots li.is-filled')).toHaveCount(count);
      await page.getByRole('button', { name: 'Megoldás' }).click();
      await expect(page.locator('.order-attempt')).toHaveCount(count);
    } else if (gameId === 'compare') {
      await page.getByRole('button', { name: /Ugyanannyi/ }).click();
      await expect(page.getByRole('button', { name: /Ugyanannyi/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await page.getByRole('button', { name: 'Megoldás' }).click();
      await expect(page.locator('.compare-value')).toHaveCount(2);
    } else {
      await page.getByRole('button', { name: /Kamu/ }).click();
      await page.getByRole('button', { name: 'Megoldás' }).click();
      await expect(page.getByRole('heading', { name: /^(Igaz|Kamu)!$/ })).toBeVisible();
      await expect(page.getByText('A ti tippetek')).toBeVisible();
    }
    await page.getByRole('button', { name: round === 5 ? 'Eredmények' : 'Következő kör' }).click();
  }

  await expect(page.getByRole('heading', { name: 'Szép játék volt!' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('setup fits the TV and offers a shorter session when content runs out', async ({ page }) => {
  // Every bundled game has 20+ prompts per level, so the short pool comes from a custom pack
  // that replaces the bundled true-or-false pack.
  const claim = (id: string, claimHu: string, isTrue: boolean) => ({
    id: `teszt-${id}`,
    gameId: 'truth',
    promptHu: 'Igaz ez az állítás, vagy kamu?',
    difficulty: 'easy',
    tags: [],
    claimHu,
    isTrue,
    explanationHu: 'Tesztállítás.',
    sources: [],
  });
  const customContent = {
    disabledPackIds: ['truth-development'],
    packs: [
      {
        schemaVersion: 1,
        id: 'teszt-rovid',
        titleHu: 'Rövid tesztcsomag',
        assets: [],
        questions: [
          claim('nap', 'A Nap egy csillag.', true),
          claim('hold', 'A Hold sajtból van.', false),
          claim('viz', 'A víz 100 °C-on forr a tengerszinten.', true),
        ],
      },
    ],
  };
  await openSetup(page, { games: ['Igaz vagy kamu?'], rounds: 20, customContent });
  await expect(page.getByRole('status')).toContainText('3 körös lesz a játék');
  await expect(page.getByRole('button', { name: 'Játék indítása (3 kör)' })).toBeEnabled();

  await page.getByRole('button', { name: /^Igaz vagy kamu\?/ }).click();
  await expect(page.getByRole('status')).toContainText('Válasszatok legalább egy játékot!');
  await expect(page.getByRole('button', { name: /^Játék indítása/ })).toBeDisabled();

  await page.getByRole('button', { name: /^Pixeltipp/ }).click();
  await page.getByRole('button', { name: /^Csapatok/ }).click();
  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    vertical: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }));
  expect(overflow).toEqual({ horizontal: false, vertical: false });
});
