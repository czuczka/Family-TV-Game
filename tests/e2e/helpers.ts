import { expect, type Page } from '@playwright/test';

const GAME_LABELS = [
  'Figyeltél?',
  'Rakd sorrendbe!',
  'Több vagy kevesebb?',
  'Igaz vagy kamu?',
  'Képbeszéd',
  'Mire való ez?',
  'Pixeltipp',
  'Mit mondana a többség?',
  'Ki tud többet?',
  'Kire illik leginkább?',
  'Generációk csatája',
] as const;

export type GameLabel = (typeof GAME_LABELS)[number];

export const escape = (text: string) => text.replace(/[?!]/g, (match) => `\\${match}`);

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/**
 * Fresh app, open setup, keep only the listed games and pick a session length. `customContent`
 * is stored as the custom pack library before the app loads.
 */
export async function openSetup(
  page: Page,
  options: {
    games?: readonly GameLabel[];
    rounds?: 5 | 10 | 15 | 20 | 'free';
    customContent?: unknown;
  } = {},
) {
  await page.goto('/');
  await page.evaluate((content) => {
    localStorage.clear();
    if (content) localStorage.setItem('csaladi-vetelkedo.content.v1', JSON.stringify(content));
  }, options.customContent);
  await page.reload();
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  const keep = new Set(options.games ?? GAME_LABELS);
  for (const label of GAME_LABELS) {
    const tile = page.getByRole('button', { name: new RegExp(`^${escape(label)}`) });
    const pressed = (await tile.getAttribute('aria-pressed')) === 'true';
    if (pressed !== keep.has(label)) await tile.click();
    await expect(tile).toHaveAttribute('aria-pressed', String(keep.has(label)));
  }
  if (options.rounds === 'free') {
    await page.getByRole('button', { name: 'Szabad játék', exact: true }).click();
  } else if (options.rounds) {
    await page.getByRole('button', { name: `${options.rounds} kör`, exact: true }).click();
  }
}

/** Ends the current challenge the way a purely verbal group would, for any game. */
export async function finishChallengeVerbally(page: Page, gameId: string) {
  if (gameId === 'survey') {
    await page.getByRole('button', { name: 'Mutasd az összeset!' }).click();
  } else if (gameId === 'auction') {
    await page.getByRole('button', { name: 'Indulhat az idő!' }).click();
    await page.getByRole('button', { name: 'Befejezés' }).click();
  } else if (gameId === 'family_vote') {
    await page.getByRole('button', { name: '3, 2, 1!' }).click();
    await page.getByRole('button', { name: 'Mindenki mutatott' }).click();
  } else {
    await page.getByRole('button', { name: 'Megoldás' }).click();
  }
}

/** Waits until the brief post-transition input guard is over, before a keyboard shortcut. */
export async function waitSettled(page: Page) {
  await expect(page.locator('.game-screen[data-settling]')).toHaveCount(0);
}
