import type { GameId, Question } from '../content/schemas';
import { getGameDefinition } from '../games/registry';
import {
  adjustTarget,
  countAnswer,
  createAuction,
  finishAuction,
  getAuctionLimits,
  passBid,
  placeBid,
  startCounting,
  uncountAnswer,
  type AuctionState,
} from './auction';
import { hashString, seededShuffle } from './rng';
import {
  countAvailableRounds,
  createSchedule,
  type ContentTheme,
  type DifficultyFilter,
} from './scheduler';
import { createTimer, pauseTimer, startTimer, type TimerState } from './timer';

export const DEFAULT_REVEAL_STAGES = [8, 16, 32, 64, 128, 256] as const;
export const ROUND_COUNT_OPTIONS = [5, 10, 15, 20] as const;
export const DEFAULT_ROUND_COUNT = 15;

export type SessionMode = 'cooperative' | 'teams' | 'individual';
export const MAX_AWARD_POINTS = 1000;
const VOTE_NAME_MAX_LENGTH = 40;
/** `mixed`: a fixed, pre-scheduled session. `free`: the host picks the game before every round. */
export type PlayMode = 'mixed' | 'free';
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
  theme: ContentTheme;
  playMode: PlayMode;
  /** Planned length of a mixed session; free play has no fixed length and ignores it. */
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
  /** Képbeszéd / Mire való ez?: the host has shown the optional hint. */
  hintShown: boolean;
  timer: TimerState | null;
  /** Mit mondana a többség? board progress. */
  survey: SurveyProgress | null;
  /** Ki tud többet? bidding and counting. */
  auction: AuctionState | null;
  /** Kire illik leginkább? countdown and optional result. */
  vote: VoteProgress | null;
  skipped: boolean;
  completed: boolean;
}>;

export type SurveyGuessOutcome = 'matched' | 'duplicate' | 'unmatched';

export type SurveyProgress = Readonly<{
  /** Answers uncovered by matched guesses, in the order they were found. */
  revealed: readonly string[];
  strikes: number;
  maxStrikes: number;
  lastGuess: Readonly<{
    text: string;
    outcome: SurveyGuessOutcome;
    answerId: string | null;
  }> | null;
  /** Team or player whose turn it is, when scores are kept. */
  activeParticipantId: string | null;
}>;

export type VoteResult = Readonly<{ kind: 'tie' }> | Readonly<{ kind: 'named'; name: string }>;

export type VoteProgress = Readonly<{
  /** Wall-clock start of the 3–2–1 countdown; `null` until the host starts it. */
  countdownAt: number | null;
  result: VoteResult | null;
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
  /** `pick`: free play waits for the host to choose the next game. */
  phase: RoundPhase | 'pick' | 'summary';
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
  | { type: 'SHOW_HINT' }
  | { type: 'SURVEY_GUESS'; guess: string; answerId: string | null }
  | { type: 'SURVEY_STRIKE' }
  | { type: 'SURVEY_DISMISS' }
  | { type: 'SET_ACTIVE_PARTICIPANT'; participantId: string }
  | { type: 'AUCTION_ADJUST'; delta: number }
  | { type: 'AUCTION_BID' }
  | { type: 'AUCTION_PASS' }
  | { type: 'AUCTION_START'; now?: number }
  | { type: 'AUCTION_COUNT'; note?: string }
  | { type: 'AUCTION_UNCOUNT' }
  | { type: 'AUCTION_FINISH'; now?: number }
  | { type: 'VOTE_COUNTDOWN'; now?: number }
  | { type: 'VOTE_RECORD'; result: VoteResult | null }
  | { type: 'PLAY_GAME'; question: Question; replay?: boolean }
  | { type: 'FINISH_SESSION'; completedAt?: string }
  | { type: 'REVEAL' }
  | { type: 'OPEN_SCORING' }
  | { type: 'AWARD_POINTS'; recipientId: string; points: number }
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
    case 'object':
      return question.options?.map((option) => option.id) ?? [];
    case 'survey':
      // Board order: most popular answer first, as on the covered slots.
      return getSurveyBoard(question).map((answer) => answer.id);
    default:
      return [];
  }
}

export function getSurveyBoard(question: Extract<Question, { gameId: 'survey' }>) {
  return [...question.answers].sort((a, b) => b.points - a.points);
}

function createTimerFor(question: Question): TimerState | null {
  if (question.gameId === 'memory') return createTimer(question.observeSeconds * 1000);
  if (question.gameId === 'auction') return createTimer(question.seconds * 1000);
  return null;
}

function createRound(
  question: Question,
  seed: number,
  settings: SessionSettings,
  roundIndex: number,
): RoundProgress {
  const participantIds = settings.participants.map((participant) => participant.id);
  return {
    questionId: question.id,
    gameId: question.gameId,
    stageIndex: 0,
    guess: null,
    guessAccepted: false,
    choices: getChoices(question, seed),
    selection: [],
    observationDone: false,
    hintShown: false,
    timer: createTimerFor(question),
    survey:
      question.gameId === 'survey'
        ? {
            revealed: [],
            strikes: 0,
            maxStrikes: question.maxStrikes,
            lastGuess: null,
            activeParticipantId: settings.scoringEnabled ? (participantIds[0] ?? null) : null,
          }
        : null,
    auction:
      question.gameId === 'auction'
        ? createAuction(participantIds, roundIndex, getAuctionLimits(question))
        : null,
    vote: question.gameId === 'family_vote' ? { countdownAt: null, result: null } : null,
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
  const base = {
    schemaVersion: 1,
    sessionId,
    seed,
    currentRoundIndex: 0,
    paused: false,
    awards: [],
    completedAt: null,
  } as const;

  if (settings.playMode === 'free') {
    if (countAvailableRounds(questions, settings) === 0) throw new InsufficientContentError();
    return { ...base, settings, schedule: [], rounds: [], phase: 'pick' };
  }

  const schedule = createSchedule(questions, { ...settings, seed });
  if (schedule.length === 0) throw new InsufficientContentError();

  const byId = new Map(questions.map((question) => [question.id, question]));

  return {
    ...base,
    settings: { ...settings, roundCount: schedule.length },
    schedule,
    rounds: schedule.map((questionId, index) =>
      createRound(byId.get(questionId)!, seed, settings, index),
    ),
    phase: 'intro',
  };
}

/** Award key of a round; includes the position because free-play replay can repeat a question. */
export function getRoundId(state: SessionState, index = state.currentRoundIndex): string {
  return `${index + 1}:${state.schedule[index]}`;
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

/** Rounds whose challenge clock runs: memory observation and the auction answer countdown. */
function hasLiveTimer(round: RoundProgress): boolean {
  return isObserving(round) || round.auction?.stage === 'counting';
}

/** Family-vote rounds (and any game without manual scoring) never touch competitive scores. */
export function canScoreRound(state: SessionState): boolean {
  if (!state.settings.scoringEnabled || state.settings.participants.length === 0) return false;
  if (state.phase === 'pick' || state.phase === 'summary') return false;
  return getGameDefinition(getCurrentRound(state).gameId).capabilities.manualScoring;
}

function updateSurvey(
  state: SessionState,
  update: (survey: SurveyProgress) => SurveyProgress,
): SessionState {
  return updateCurrentRound(state, (current) =>
    current.survey ? { ...current, survey: update(current.survey) } : current,
  );
}

function updateAuction(
  state: SessionState,
  update: (auction: AuctionState) => AuctionState,
): SessionState {
  const auction = getCurrentRound(state).auction;
  if (!auction) return state;
  const next = update(auction);
  return next === auction
    ? state
    : updateCurrentRound(state, (current) => ({ ...current, auction: next }));
}

const CHOICE_GAMES: ReadonlySet<GameId> = new Set(['memory', 'compare', 'truth', 'object']);
const HINT_GAMES: ReadonlySet<GameId> = new Set(['rebus', 'object']);

/** Free play between rounds: only choosing the next game or finishing is possible. */
function pickReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'PLAY_GAME': {
      const { question } = action;
      if (!state.settings.gameIds.includes(question.gameId)) return state;
      if (state.schedule.includes(question.id) && !action.replay) return state;
      return {
        ...state,
        schedule: [...state.schedule, question.id],
        rounds: [
          ...state.rounds,
          createRound(
            question,
            state.seed + state.schedule.length,
            state.settings,
            state.schedule.length,
          ),
        ],
        currentRoundIndex: state.schedule.length,
        phase: 'intro',
        paused: false,
      };
    }
    case 'FINISH_SESSION':
      return {
        ...state,
        phase: 'summary',
        paused: false,
        completedAt: action.completedAt ?? new Date().toISOString(),
      };
    default:
      return state;
  }
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  if (state.phase === 'summary') return state;
  if (state.phase === 'pick') return pickReducer(state, action);
  const round = getCurrentRound(state);
  const inPlay = state.phase === 'challenge' && !state.paused;

  switch (action.type) {
    case 'START_ROUND': {
      if (state.phase !== 'intro' || state.paused) return state;
      const now = action.now ?? Date.now();
      const started = updateCurrentRound(state, (current) => ({
        ...current,
        timer:
          current.timer && isObserving(current) ? startTimer(current.timer, now) : current.timer,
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

    case 'SHOW_HINT':
      if (!inPlay || !HINT_GAMES.has(round.gameId) || round.hintShown) return state;
      return updateCurrentRound(state, (current) => ({ ...current, hintShown: true }));

    case 'SURVEY_GUESS': {
      const survey = round.survey;
      if (!inPlay || !survey || !canSurveyGuess(survey, round.choices.length)) return state;
      const text = action.guess.trim().slice(0, 80);
      if (!text) return state;
      const answerId =
        action.answerId && round.choices.includes(action.answerId) ? action.answerId : null;
      let outcome: SurveyGuessOutcome = 'unmatched';
      if (answerId) outcome = survey.revealed.includes(answerId) ? 'duplicate' : 'matched';
      return updateSurvey(state, (current) => ({
        ...current,
        revealed: outcome === 'matched' ? [...current.revealed, answerId!] : current.revealed,
        lastGuess: { text, outcome, answerId },
      }));
    }

    case 'SURVEY_STRIKE': {
      const survey = round.survey;
      if (!inPlay || !survey || survey.lastGuess?.outcome !== 'unmatched') return state;
      if (survey.strikes >= survey.maxStrikes) return state;
      return updateSurvey(state, (current) => ({
        ...current,
        strikes: current.strikes + 1,
        lastGuess: null,
      }));
    }

    case 'SURVEY_DISMISS':
      if (!inPlay || !round.survey?.lastGuess) return state;
      return updateSurvey(state, (current) => ({ ...current, lastGuess: null }));

    case 'SET_ACTIVE_PARTICIPANT':
      if (!inPlay || !round.survey || !state.settings.scoringEnabled) return state;
      if (!state.settings.participants.some(({ id }) => id === action.participantId)) return state;
      return updateSurvey(state, (current) => ({
        ...current,
        activeParticipantId: action.participantId,
      }));

    case 'AUCTION_ADJUST':
      if (!inPlay || !Number.isInteger(action.delta)) return state;
      return updateAuction(state, (auction) => adjustTarget(auction, action.delta));

    case 'AUCTION_BID':
      if (!inPlay) return state;
      return updateAuction(state, placeBid);

    case 'AUCTION_PASS':
      if (!inPlay) return state;
      return updateAuction(state, passBid);

    case 'AUCTION_START': {
      if (!inPlay || !round.auction) return state;
      const started = updateAuction(state, startCounting);
      if (started === state) return state;
      const now = action.now ?? Date.now();
      return updateCurrentRound(started, (current) => ({
        ...current,
        timer: current.timer ? startTimer(current.timer, now) : null,
      }));
    }

    case 'AUCTION_COUNT':
      if (!inPlay) return state;
      return updateAuction(state, (auction) => countAnswer(auction, action.note));

    case 'AUCTION_UNCOUNT':
      if (!inPlay) return state;
      return updateAuction(state, uncountAnswer);

    case 'AUCTION_FINISH': {
      // A timeout may arrive while the pause dialog opens; the result is still the same.
      if (state.phase !== 'challenge' || round.auction?.stage !== 'counting') return state;
      const now = action.now ?? Date.now();
      const finished = updateCurrentRound(state, (current) => ({
        ...current,
        auction: current.auction ? finishAuction(current.auction) : null,
        timer: current.timer ? pauseTimer(current.timer, now) : null,
      }));
      return { ...finished, phase: 'reveal' };
    }

    case 'VOTE_COUNTDOWN':
      if (!inPlay || !round.vote || round.vote.countdownAt !== null) return state;
      return updateCurrentRound(state, (current) => ({
        ...current,
        vote: { ...current.vote!, countdownAt: action.now ?? Date.now() },
      }));

    case 'VOTE_RECORD': {
      if (state.phase !== 'reveal' || state.paused || !round.vote) return state;
      let result: VoteResult | null = action.result;
      if (result?.kind === 'named') {
        const name = result.name.trim().slice(0, VOTE_NAME_MAX_LENGTH);
        result = name ? { kind: 'named', name } : null;
        if (!result) return state;
      }
      return updateCurrentRound(state, (current) => ({
        ...current,
        vote: { ...current.vote!, result },
      }));
    }

    case 'PLAY_GAME':
    case 'FINISH_SESSION':
      return state;

    case 'REVEAL':
      // The memory question must be on screen first, so the scene can never be revealed early.
      // An auction ends only through its own result (finish or timeout).
      if (!inPlay || isObserving(round) || round.gameId === 'auction') return state;
      return { ...state, phase: 'reveal' };

    case 'OPEN_SCORING':
      if (state.phase !== 'reveal' || !canScoreRound(state)) return state;
      return { ...state, phase: 'scoring' };

    case 'AWARD_POINTS': {
      if (state.phase !== 'scoring' || state.paused || !canScoreRound(state)) return state;
      if (!Number.isInteger(action.points) || action.points < 1) return state;
      if (action.points > MAX_AWARD_POINTS) return state;
      const roundId = getRoundId(state);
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

    case 'UNDO_LAST_AWARD': {
      // Undo only reaches this round's awards; earlier rounds' history stays untouched.
      if (state.phase !== 'scoring' || state.paused) return state;
      const last = state.awards.at(-1);
      if (!last || last.roundId !== getRoundId(state)) return state;
      return { ...state, awards: state.awards.slice(0, -1) };
    }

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
          current.timer && state.phase === 'challenge' && hasLiveTimer(current)
            ? startTimer(current.timer, now)
            : current.timer,
      }));
      return { ...resumed, paused: false };
    }
  }
}

function canSurveyGuess(survey: SurveyProgress, answerCount: number): boolean {
  return survey.strikes < survey.maxStrikes && survey.revealed.length < answerCount;
}

/** Guessing ends at the strike limit or once the whole board has been found. */
export function isSurveyGuessingOver(round: RoundProgress): boolean {
  return round.survey !== null && !canSurveyGuess(round.survey, round.choices.length);
}

function advanceToNextRound(state: SessionState, completedAt?: string): SessionState {
  if (state.settings.playMode === 'free') return { ...state, phase: 'pick', paused: false };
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
