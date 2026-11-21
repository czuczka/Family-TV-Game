import { gameRegistry } from '../../src/games/registry';

describe('gameRegistry', () => {
  it('contains all eleven planned minigames with Hungarian metadata', () => {
    expect(Object.keys(gameRegistry)).toHaveLength(11);
    expect(gameRegistry.pixel.labelHu).toBe('Pixeltipp');
    expect(gameRegistry.family_vote.capabilities.manualScoring).toBe(false);
  });
});
