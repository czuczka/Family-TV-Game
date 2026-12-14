import { fireEvent, render, screen, within } from '@testing-library/react';
import { ImageCredits } from '../../src/app/ImageCredits';
import { playablePacks } from '../../src/content/bundledPacks';

it('lists the author, licence and source of every bundled photo', () => {
  render(<ImageCredits />);
  const photos = playablePacks.flatMap((pack) => pack.assets).filter((a) => a.sourceUrl);
  fireEvent.click(screen.getByText(`Képek forrása (${photos.length} fénykép)`));
  const list = screen.getByRole('list', { name: 'Képek forrása' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(photos.length);
  const owl = within(list)
    .getByText(/pixel\/bagoly\.jpg/)
    .closest('li')!;
  expect(owl).toHaveTextContent('Charles Patrick Ewing');
  expect(owl).toHaveTextContent('CC BY 2.0');
  expect(owl).toHaveTextContent('https://commons.wikimedia.org/wiki/File:');
});
