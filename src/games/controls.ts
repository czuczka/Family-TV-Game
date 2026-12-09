import type { Question } from '../content/schemas';
import { canStartCounting } from '../engine/auction';
import { DEFAULT_REVEAL_STAGES, isSurveyGuessingOver, type RoundProgress } from '../engine/session';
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
    case 'survey': {
      // Space never uncovers the whole board by accident while guesses are still coming.
      const over = isSurveyGuessingOver(round);
      return {
        buttons: [{ ...reveal, id: 'reveal-all', label: 'Mutasd az összeset!' }],
        spaceAction: over ? reveal.action : null,
        hint: over ? DEFAULT_HINT : 'Írd be az elhangzott tippet · Esc: szünet',
      };
    }
    case 'auction': {
      const auction = round.auction;
      if (!auction) return { buttons: [], spaceAction: null, hint: 'Esc: szünet' };
      if (canStartCounting(auction)) {
        const start = { type: 'AUCTION_START' } as const;
        return {
          buttons: [
            { id: 'auction-start', label: 'Indulhat az idő!', action: start, variant: 'primary' },
          ],
          spaceAction: start,
          hint: 'Szóköz: indul az idő · Esc: szünet',
        };
      }
      if (auction.stage === 'counting') {
        const count = { type: 'AUCTION_COUNT' } as const;
        const reached = auction.count >= auction.target;
        return {
          buttons: [
            {
              id: 'auction-uncount',
              label: 'Visszavonás',
              action: { type: 'AUCTION_UNCOUNT' },
              variant: 'secondary',
              disabled: auction.count === 0,
            },
            {
              id: 'auction-finish',
              label: reached ? 'Teljesítve!' : 'Befejezés',
              action: { type: 'AUCTION_FINISH' },
              variant: reached ? 'primary' : 'secondary',
            },
            { id: 'auction-count', label: '+1 jó válasz', action: count, variant: 'primary' },
          ],
          spaceAction: count,
          hint: 'Szóköz: +1 jó válasz · Esc: szünet',
        };
      }
      return { buttons: [], spaceAction: null, hint: 'Licitáljatok sorban! · Esc: szünet' };
    }
    case 'family_vote': {
      const started = round.vote?.countdownAt != null;
      const countdown = { type: 'VOTE_COUNTDOWN' } as const;
      const done = {
        ...reveal,
        label: 'Mindenki mutatott',
        variant: started ? 'primary' : 'secondary',
      } as const;
      return {
        buttons: [
          {
            id: 'vote-countdown',
            label: '3, 2, 1!',
            action: countdown,
            variant: started ? 'secondary' : 'primary',
            disabled: started,
          },
          done,
        ],
        spaceAction: started ? reveal.action : countdown,
        hint: started ? 'Szóköz: tovább · Esc: szünet' : 'Szóköz: visszaszámlálás · Esc: szünet',
      };
    }
    default:
      return { buttons: [reveal], spaceAction: reveal.action, hint: DEFAULT_HINT };
  }
}
