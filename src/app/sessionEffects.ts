import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SessionAction, SessionState } from '../engine/session';
import { getGameDefinition } from '../games/registry';
import { cancelSpeech, speakHungarian } from '../services/speech';
import { usePreferences } from './preferencesContext';

/**
 * After a phase or round change, progression buttons ignore input briefly. A double click or a held
 * Enter therefore can never jump over a reveal or the scoring step that replaced the first button.
 */
export const SETTLE_MS = 350;

const PROGRESSION_ACTIONS: ReadonlySet<SessionAction['type']> = new Set([
  'START_ROUND',
  'END_OBSERVATION',
  'REVEAL',
  'OPEN_SCORING',
  'NEXT_ROUND',
  'SKIP_ROUND',
  'AUCTION_START',
  'AUCTION_FINISH',
  'VOTE_COUNTDOWN',
]);

export function isProgressionAction(action: SessionAction): boolean {
  return PROGRESSION_ACTIONS.has(action.type);
}

export function useSettledDispatch(
  key: string,
  dispatch: (action: SessionAction) => void,
  settleMs: number = SETTLE_MS,
) {
  const [settledKey, setSettledKey] = useState(key);
  const changedAt = useRef<number | null>(null);
  const settling = settleMs > 0 && key !== settledKey;

  // Layout effect: the guard is armed in the same commit that shows the new buttons.
  useLayoutEffect(() => {
    if (!settling) return;
    changedAt.current = performance.now();
    const timeout = window.setTimeout(() => setSettledKey(key), settleMs);
    return () => window.clearTimeout(timeout);
  }, [key, settleMs, settling]);

  const guarded = useCallback(
    (action: SessionAction) => {
      const recent = changedAt.current !== null && performance.now() - changedAt.current < settleMs;
      if ((settling || recent) && isProgressionAction(action)) return;
      dispatch(action);
    },
    [dispatch, settleMs, settling],
  );

  return { settling, dispatch: guarded };
}

/**
 * Sound cues and optional speech for session transitions. Anything still sounding stops whenever
 * the phase or round changes, the game pauses or the session screen closes, so audio never carries
 * over into the wrong round.
 */
export function useSessionCues(state: SessionState) {
  const { audio, preferences, voiceAvailable } = usePreferences();
  const previous = useRef<SessionState | null>(null);
  const speak = preferences.speechEnabled && voiceAvailable;

  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    const stepChanged =
      before !== null &&
      (before.currentRoundIndex !== state.currentRoundIndex || before.phase !== state.phase);

    if (stepChanged || (state.paused && before !== null && !before.paused)) {
      audio.stopAll();
      cancelSpeech();
    }
    if (state.paused) return;

    const enteredIntro = state.phase === 'intro' && (before === null || stepChanged);
    if (enteredIntro && speak) {
      const game = getGameDefinition(state.rounds[state.currentRoundIndex].gameId);
      speakHungarian(`${game.labelHu}. ${game.instructionHu}`);
    }
    if (!before || before.paused) return;

    if (stepChanged) {
      if (state.phase === 'challenge' && before.phase === 'intro') audio.play('start');
      else if (state.phase === 'reveal') audio.play('reveal');
      else if (state.phase === 'summary') audio.play('fanfare');
      return;
    }

    if (state.awards.length > before.awards.length) {
      audio.play('award');
      return;
    }
    const now = state.rounds[state.currentRoundIndex];
    const then = before.rounds[before.currentRoundIndex];
    if (!now || !then) return;
    if (now.survey && then.survey) {
      if (now.survey.revealed.length > then.survey.revealed.length) audio.play('match');
      else if (now.survey.strikes > then.survey.strikes) audio.play('strike');
    }
    if (now.auction && then.auction && now.auction.count > then.auction.count) audio.play('match');
  }, [audio, speak, state]);

  useEffect(
    () => () => {
      audio.stopAll();
      cancelSpeech();
    },
    [audio],
  );
}
