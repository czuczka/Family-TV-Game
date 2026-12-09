import type { GameId, Question } from '../content/schemas';
import { hashString, seededShuffle } from './rng';
import { createSchedule, type DifficultyFilter } from './scheduler';
import { createTimer, pauseTimer, startTimer, type TimerState } from './timer';

export const DEFAULT_REVEAL_STAGES = [8, 16, 32, 64, 128, 256] as const;
export const ROUND_COUNT_OPTIONS = [5, 10, 15, 20] as const;
export const DEFAULT_ROUND_COUNT = 15;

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
  gameIds: readonly GameId[];
  difficulty: DifficultyFilter;
  roundCount: number;
}>;

export type RoundProgress = Readonly<{
  questionId: string;
  gameId: GameId;
  /** Pixeltipp clarity stage. */
  stageIndex: number;
  /** Pixeltipp typed guess. */
  guess: string | null;
  guessAccepted: boolean;
  /** Selectable stable IDs in display order (options, sort items, comparison sides). */
  choices: readonly string[];
  /** Group's on-screen answer: one ID for choice games, the picked order for sorting. */
  selection: readonly string[];
  /** Figyeltél?: the scene has been hidden for good and the question may be shown. */
  observationDone: boolean;
  timer: TimerState | null;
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
  | { type: 'START_ROUND'; now?: number }
  | { type: 'END_OBSERVATION'; now?: number }
  | { type: 'ADVANCE_STAGE'; stageCount: number }
  | { type: 'SUBMIT_GUESS'; guess: string; accepted: boolean }
  | { type: 'SELECT_OPTION'; optionId: string }
  | { type: 'SORT_PICK'; itemId: string }
  | { type: 'SORT_UNDO' }
  | { type: 'SORT_RESET' }
  | { type: 'REVEAL' }
  | { type: 'OPEN_SCORING' }
  | { type: 'AWARD_POINTS'; recipientId: string; points: 50 | 100 }
  | { type: 'UNDO_LAST_AWARD' }
  | { type: 'SKIP_ROUND' }
  | { type: 'NEXT_ROUND'; completedAt?: string }
  | { type: 'PAUSE'; now?: number }
  | { type: 'RESUME'; now?: number };

export class InsufficientContentError extends Error {
  constructor() {
    super('A választott beállításokkal egyetlen kérdés sem érhető el.');
    this.name = 'InsufficientContentError';
  }
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `session-${Date.now()}`;
}

/** Display order for sort items: seeded, stable per round, and never already the answer. */
export function getSortDisplayOrder(
  question: Extract<Question, { gameId: 'sort' }>,
  seed: number,
): string[] {
  const correct = getCorrectSortOrder(question);
  const baseSeed = (seed ^ hashString(question.id)) >>> 0;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const order = seededShuffle(correct, baseSeed + attempt);
    if (order.some((id, index) => id !== correct[index])) return order;
  }
  return [...correct.slice(1), correct[0]];
}

export function getCorrectSortOrder(question: Extract<Question, { gameId: 'sort' }>): string[] {
  return [...question.items]
    .sort((a, b) => (question.direction === 'ascending' ? a.value - b.value : b.value - a.value))
    .map((item) => item.id);
}

function getChoices(question: Question, seed: number): string[] {
  switch (question.gameId) {
    case 'memory':
      return question.options.map((option) => option.id);
    case 'sort':
      return getSortDisplayOrder(question, seed);
    case 'compare':
      return question.allowEqual ? ['left', 'equal', 'right'] : ['left', 'right'];
    case 'truth':
      return ['true', 'false'];
    default:
      return [];
  }
}

function createRound(question: Question, seed: number): RoundProgress {
  return {
    questionId: question.id,
    gameId: question.gameId,
    stageIndex: 0,
    guess: null,
    guessAccepted: false,
    choices: getChoices(question, seed),
    selection: [],
    observationDone: false,
    timer: question.gameId === 'memory' ? createTimer(question.observeSeconds * 1000) : null,
    skipped: false,
    completed: false,
  };
}

export function createSession(
  settings: SessionSettings,
  questions: readonly Question[],
  seed = Date.now(),
  sessionId = createSessionId(),
): SessionState {
  const schedule = createSchedule(questions, {
    gameIds: settings.gameIds,
    difficulty: settings.difficulty,
    roundCount: settings.roundCount,
    seed,
  });
  if (schedule.length === 0) throw new InsufficientContentError();

  const byId = new Map(questions.map((question) => [question.id, question]));

  return {
    schemaVersion: 1,
    sessionId,
    seed,
    settings: { ...settings, roundCount: schedule.length },
    schedule,
    rounds: schedule.map((questionId) => createRound(byId.get(questionId)!, seed)),
    currentRoundIndex: 0,
    phase: 'intro',
    paused: false,
    awards: [],
    completedAt: null,
  };
}

export function getCurrentRound(state: SessionState): RoundProgress {
  return state.rounds[state.currentRoundIndex];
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

function isObserving(round: RoundProgress): boolean {
  return round.gameId === 'memory' && !round.observationDone;
}

const CHOICE_GAMES: ReadonlySet<GameId> = new Set(['memory', 'compare', 'truth']);

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  if (state.phase === 'summary') return state;
  const round = getCurrentRound(state);
  const inPlay = state.phase === 'challenge' && !state.paused;

  switch (action.type) {
    case 'START_ROUND': {
      if (state.phase !== 'intro' || state.paused) return state;
      const now = action.now ?? Date.now();
      const started = updateCurrentRound(state, (current) => ({
        ...current,
        timer: current.timer && isObserving(current) ? startTimer(current.timer, now) : null,
      }));
      return { ...started, phase: 'challenge' };
    }

    case 'END_OBSERVATION': {
      if (!inPlay || !isObserving(round)) return state;
      const now = action.now ?? Date.now();
      return updateCurrentRound(state, (current) => ({
        ...current,
        observationDone: true,
        timer: current.timer ? pauseTimer(current.timer, now) : null,
      }));
    }

    case 'ADVANCE_STAGE':
      if (!inPlay || round.gameId !== 'pixel') return state;
      return updateCurrentRound(state, (current) => ({
        ...current,
        stageIndex: Math.min(current.stageIndex + 1, Math.max(0, action.stageCount - 1)),
      }));

    case 'SUBMIT_GUESS': {
      if (!inPlay || round.gameId !== 'pixel') return state;
      const guess = action.guess.trim().slice(0, 80);
      if (!guess) return state;
      const guessed = updateCurrentRound(state, (current) => ({
        ...current,
        guess,
        guessAccepted: action.accepted,
      }));
      return action.accepted ? { ...guessed, phase: 'reveal' } : guessed;
    }

    case 'SELECT_OPTION':
      if (!inPlay || !CHOICE_GAMES.has(round.gameId) || isObserving(round)) return state;
      if (!round.choices.includes(action.optionId)) return state;
      return updateCurrentRound(state, (current) => ({
        ...current,
        selection: current.selection[0] === action.optionId ? [] : [action.optionId],
      }));

    case 'SORT_PICK':
      if (!inPlay || round.gameId !== 'sort') return state;
      if (!round.choices.includes(action.itemId) || round.selection.includes(action.itemId)) {
        return state;
      }
      return updateCurrentRound(state, (current) => ({
        ...current,
        selection: [...current.selection, action.itemId],
      }));

    case 'SORT_UNDO':
      if (!inPlay || round.gameId !== 'sort' || round.selection.length === 0) return state;
      return updateCurrentRound(state, (current) => ({
        ...current,
        selection: current.selection.slice(0, -1),
      }));

    case 'SORT_RESET':
      if (!inPlay || round.gameId !== 'sort' || round.selection.length === 0) return state;
      return updateCurrentRound(state, (current) => ({ ...current, selection: [] }));

    case 'REVEAL':
      // The memory question must be on screen first, so the scene can never be revealed early.
      return inPlay && !isObserving(round) ? { ...state, phase: 'reveal' } : state;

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
      const skipped = updateCurrentRound(state, (current) => ({
        ...current,
        timer: current.timer ? pauseTimer(current.timer, Date.now()) : null,
        skipped: true,
        completed: true,
      }));
      return advanceToNextRound(skipped);
    }

    case 'NEXT_ROUND':
      if (state.phase !== 'reveal' && state.phase !== 'scoring') return state;
      return advanceToNextRound(
        updateCurrentRound(state, (current) => ({ ...current, completed: true })),
        action.completedAt,
      );

    case 'PAUSE': {
      if (state.paused) return state;
      const now = action.now ?? Date.now();
      const paused = updateCurrentRound(state, (current) => ({
        ...current,
        timer: current.timer ? pauseTimer(current.timer, now) : null,
      }));
      return { ...paused, paused: true };
    }

    case 'RESUME': {
      if (!state.paused) return state;
      const now = action.now ?? Date.now();
      const resumed = updateCurrentRound(state, (current) => ({
        ...current,
        timer:
          current.timer && state.phase === 'challenge' && isObserving(current)
            ? startTimer(current.timer, now)
            : current.timer,
      }));
      return { ...resumed, paused: false };
    }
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

export function isExactSortOrder(
  question: Extract<Question, { gameId: 'sort' }>,
  selection: readonly string[],
): boolean {
  const correct = getCorrectSortOrder(question);
  return selection.length === correct.length && selection.every((id, i) => id === correct[i]);
}
