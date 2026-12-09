import type { Question } from '../content/schemas';
import { DEFAULT_REVEAL_STAGES, type RoundProgress } from '../engine/session';
import type { ChallengeControls, HostButton } from './types';

const reveal: HostButton = {
  id: 'reveal',
  label: 'Megoldás',
  action: { type: 'REVEAL' },
  variant: 'primary',
};
const DEFAULT_HINT = 'Szóköz: megoldás · Esc: szünet';

export function getPixelStages(
  question: Extract<Question, { gameId: 'pixel' }>,
): readonly number[] {
  return question.revealStages ?? DEFAULT_REVEAL_STAGES;
}

/** Host-bar buttons and the `Space` shortcut for the challenge phase of each game. */
export function getChallengeControls(question: Question, round: RoundProgress): ChallengeControls {
  switch (question.gameId) {
    case 'pixel': {
      const stageCount = getPixelStages(question).length;
      const atLastStage = round.stageIndex >= stageCount - 1;
      const advance = { type: 'ADVANCE_STAGE', stageCount } as const;
      return {
        buttons: [
          { ...reveal, variant: 'secondary' },
          {
            id: 'advance',
            label: 'Élesebben',
            action: advance,
            variant: 'primary',
            disabled: atLastStage,
          },
        ],
        spaceAction: atLastStage ? reveal.action : advance,
        hint: 'Szóköz: fő művelet · Esc: szünet',
      };
    }
    case 'memory': {
      if (!round.observationDone) {
        const endObservation = { type: 'END_OBSERVATION' } as const;
        return {
          buttons: [
            {
              id: 'end-observation',
              label: 'Jöhet a kérdés',
              action: endObservation,
              variant: 'primary',
            },
          ],
          spaceAction: endObservation,
          hint: 'A kép a visszaszámlálás végén eltűnik · Esc: szünet',
        };
      }
      return { buttons: [reveal], spaceAction: reveal.action, hint: DEFAULT_HINT };
    }
    case 'sort': {
      const empty = round.selection.length === 0;
      return {
        buttons: [
          {
            id: 'sort-undo',
            label: 'Visszavonás',
            action: { type: 'SORT_UNDO' },
            variant: 'secondary',
            disabled: empty,
          },
          {
            id: 'sort-reset',
            label: 'Újrakezdés',
            action: { type: 'SORT_RESET' },
            variant: 'secondary',
            disabled: empty,
          },
          reveal,
        ],
        spaceAction: reveal.action,
        hint: DEFAULT_HINT,
      };
    }
    case 'rebus':
    case 'object': {
      // Space only ever reveals: the hint is an explicit, separate host choice.
      if (!question.hintHu) {
        return { buttons: [reveal], spaceAction: reveal.action, hint: DEFAULT_HINT };
      }
      return {
        buttons: [
          {
            id: 'hint',
            label: round.hintShown ? 'Segítség megadva' : 'Segítség',
            action: { type: 'SHOW_HINT' },
            variant: 'secondary',
            disabled: round.hintShown,
          },
          reveal,
        ],
        spaceAction: reveal.action,
        hint: DEFAULT_HINT,
      };
    }
    default:
      return { buttons: [reveal], spaceAction: reveal.action, hint: DEFAULT_HINT };
  }
}
