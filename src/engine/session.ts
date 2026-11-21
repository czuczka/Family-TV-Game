import type { Question } from '../content/schemas';
import { createPixelSchedule } from './scheduler';

export const DEFAULT_REVEAL_STAGES = [8, 16, 32, 64, 128, 256] as const;
export const SESSION_ROUND_COUNT = 5;

export type SessionMode = 'cooperative' | 'teams';
export type RoundPhase = 'intro' | 'challenge' | 'reveal' | 'scoring';

export type Participant = Readonly<{
  id: string;
  name: string;
  color: string;
}>;

export type SessionSettings = Readonly<{
  mode: SessionMode;
  scoringEnabled: boolean;
  participants: readonly Participant[];
}>;

export type RoundProgress = Readonly<{
  questionId: string;
  stageIndex: number;
  guess: string | null;
  guessAccepted: boolean;
  skipped: boolean;
  completed: boolean;
}>;

export type ScoreAward = Readonly<{
  id: string;
  roundId: string;
  recipientId: string;
  points: number;
}>;

export type SessionState = Readonly<{
  schemaVersion: 1;
  sessionId: string;
  seed: number;
  settings: SessionSettings;
  schedule: readonly string[];
  rounds: readonly RoundProgress[];
  currentRoundIndex: number;
  phase: RoundPhase | 'summary';
  paused: boolean;
  awards: readonly ScoreAward[];
  completedAt: string | null;
}>;

export type SessionAction =
  | { type: 'START_ROUND' }
  | { type: 'ADVANCE_STAGE'; stageCount: number }
  | { type: 'SUBMIT_GUESS'; guess: string; accepted: boolean }
  | { type: 'REVEAL' }
  | { type: 'OPEN_SCORING' }
  | { type: 'AWARD_POINTS'; recipientId: string; points: 50 | 100 }
  | { type: 'UNDO_LAST_AWARD' }
  | { type: 'SKIP_ROUND' }
  | { type: 'NEXT_ROUND'; completedAt?: string }
  | { type: 'PAUSE' }
  | { type: 'RESUME' };

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `session-${Date.now()}`;
}

export function createSession(
  settings: SessionSettings,
  questions: readonly Question[],
  seed = Date.now(),
  sessionId = createSessionId(),
): SessionState {
  const schedule = createPixelSchedule(questions, SESSION_ROUND_COUNT, seed);

  return {
    schemaVersion: 1,
    sessionId,
    seed,
    settings,
    schedule,
    rounds: schedule.map((questionId) => ({
      questionId,
      stageIndex: 0,
      guess: null,
      guessAccepted: false,
      skipped: false,
      completed: false,
    })),
    currentRoundIndex: 0,
    phase: 'intro',
    paused: false,
    awards: [],
    completedAt: null,
  };
}

function updateCurrentRound(
  state: SessionState,
  update: (round: RoundProgress) => RoundProgress,
): SessionState {
  return {
    ...state,
    rounds: state.rounds.map((round, index) =>
      index === state.currentRoundIndex ? update(round) : round,
    ),
  };
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  if (state.phase === 'summary') return state;

  switch (action.type) {
    case 'START_ROUND':
      return state.phase === 'intro' && !state.paused ? { ...state, phase: 'challenge' } : state;

    case 'ADVANCE_STAGE':
      if (state.phase !== 'challenge' || state.paused) return state;
      return updateCurrentRound(state, (round) => ({
        ...round,
        stageIndex: Math.min(round.stageIndex + 1, Math.max(0, action.stageCount - 1)),
      }));

    case 'SUBMIT_GUESS': {
      if (state.phase !== 'challenge' || state.paused) return state;
      const guess = action.guess.trim().slice(0, 80);
      if (!guess) return state;
      const guessed = updateCurrentRound(state, (round) => ({
        ...round,
        guess,
        guessAccepted: action.accepted,
      }));
      return action.accepted ? { ...guessed, phase: 'reveal' } : guessed;
    }

    case 'REVEAL':
      return state.phase === 'challenge' && !state.paused ? { ...state, phase: 'reveal' } : state;

    case 'OPEN_SCORING':
      if (state.phase !== 'reveal' || !state.settings.scoringEnabled) return state;
      return { ...state, phase: 'scoring' };

    case 'AWARD_POINTS': {
      if (state.phase !== 'scoring' || state.paused || !state.settings.scoringEnabled) return state;
      const roundId = state.schedule[state.currentRoundIndex];
      const validRecipient = state.settings.participants.some(
        (participant) => participant.id === action.recipientId,
      );
      const duplicate = state.awards.some(
        (award) => award.roundId === roundId && award.recipientId === action.recipientId,
      );
      if (!validRecipient || duplicate) return state;

      return {
        ...state,
        awards: [
          ...state.awards,
          {
            id: `${state.sessionId}-${roundId}-${action.recipientId}`,
            roundId,
            recipientId: action.recipientId,
            points: action.points,
          },
        ],
      };
    }

    case 'UNDO_LAST_AWARD':
      return state.phase === 'scoring' && state.awards.length > 0
        ? { ...state, awards: state.awards.slice(0, -1) }
        : state;

    case 'SKIP_ROUND': {
      if ((state.phase !== 'intro' && state.phase !== 'challenge') || state.paused) return state;
      const skipped = updateCurrentRound(state, (round) => ({
        ...round,
        skipped: true,
        completed: true,
      }));
      return advanceToNextRound(skipped);
    }

    case 'NEXT_ROUND':
      if (state.phase !== 'reveal' && state.phase !== 'scoring') return state;
      return advanceToNextRound(
        updateCurrentRound(state, (round) => ({ ...round, completed: true })),
        action.completedAt,
      );

    case 'PAUSE':
      return state.paused ? state : { ...state, paused: true };

    case 'RESUME':
      return state.paused ? { ...state, paused: false } : state;
  }
}

function advanceToNextRound(state: SessionState, completedAt?: string): SessionState {
  const isLastRound = state.currentRoundIndex >= state.schedule.length - 1;
  if (isLastRound) {
    return {
      ...state,
      phase: 'summary',
      paused: false,
      completedAt: completedAt ?? new Date().toISOString(),
    };
  }

  return {
    ...state,
    currentRoundIndex: state.currentRoundIndex + 1,
    phase: 'intro',
    paused: false,
  };
}

export function getScore(state: SessionState, participantId: string): number {
  return state.awards
    .filter((award) => award.recipientId === participantId)
    .reduce((total, award) => total + award.points, 0);
}

export function getPixelQuestion(
  questions: readonly Question[],
  questionId: string,
): Extract<Question, { gameId: 'pixel' }> {
  const question = questions.find(
    (candidate): candidate is Extract<Question, { gameId: 'pixel' }> =>
      candidate.id === questionId && candidate.gameId === 'pixel',
  );
  if (!question) throw new Error(`Hiányzó Pixeltipp feladvány: ${questionId}`);
  return question;
}
