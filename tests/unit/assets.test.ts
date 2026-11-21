import { resolveAssetPath } from '../../src/services/assets';

describe('resolveAssetPath', () => {
  it('keeps public assets relative to the configured deployment base', () => {
    expect(resolveAssetPath('assets/pelda.svg', './')).toBe('./assets/pelda.svg');
    expect(resolveAssetPath('/assets/pelda.svg', '/csaladi-jatek')).toBe(
      '/csaladi-jatek/assets/pelda.svg',
    );
  });
});
