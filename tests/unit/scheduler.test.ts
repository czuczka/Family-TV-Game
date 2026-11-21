import { pixelQuestions } from '../../src/content/pixelContent';
import { createPixelSchedule } from '../../src/engine/scheduler';

describe('createPixelSchedule', () => {
  it('is deterministic and never repeats a question', () => {
    const first = createPixelSchedule(pixelQuestions, 5, 2026);
    const second = createPixelSchedule(pixelQuestions, 5, 2026);

    expect(first).toEqual(second);
    expect(first).toHaveLength(5);
    expect(new Set(first).size).toBe(5);
  });

  it('reports insufficient content in Hungarian', () => {
    expect(() => createPixelSchedule(pixelQuestions.slice(0, 2), 5, 1)).toThrow(
      /Nincs elég Pixeltipp feladvány/,
    );
  });
});
