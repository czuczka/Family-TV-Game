import { z } from 'zod';
import type { SessionState } from '../engine/session';

const STORAGE_KEY = 'csaladi-vetelkedo.session.v1';

const gameIdSchema = z.enum([
  'memory',
  'sort',
  'compare',
  'survey',
  'rebus',
  'truth',
  'object',
  'auction',
  'family_vote',
  'generations',
  'pixel',
]);

const participantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  color: z.string().min(1),
});

const timerSchema = z.object({
  durationMs: z.number().nonnegative(),
  elapsedMs: z.number().nonnegative(),
  runningSince: z.number().nullable(),
});

const surveySchema = z.object({
  revealed: z.array(z.string().min(1)),
  strikes: z.number().int().nonnegative(),
  maxStrikes: z.number().int().positive(),
  lastGuess: z
    .object({
      text: z.string(),
      outcome: z.enum(['matched', 'duplicate', 'unmatched']),
      answerId: z.string().nullable(),
    })
    .nullable(),
  activeParticipantId: z.string().nullable(),
});

const auctionSchema = z.object({
  stage: z.enum(['bidding', 'ready', 'counting', 'done']),
  order: z.array(z.string().min(1)),
  turn: z.number().int().nonnegative(),
  bids: z.array(
    z.object({ participantId: z.string().min(1), amount: z.number().int().positive() }),
  ),
  passed: z.array(z.string().min(1)),
  target: z.number().int().positive(),
  winnerId: z.string().nullable(),
  count: z.number().int().nonnegative(),
  notes: z.array(z.string()),
  outcome: z.enum(['success', 'fail']).nullable(),
  minBid: z.number().int().positive(),
  maxBid: z.number().int().positive(),
});

const voteSchema = z.object({
  countdownAt: z.number().nullable(),
  result: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.literal('tie') }),
      z.object({ kind: z.literal('named'), name: z.string().min(1) }),
    ])
    .nullable(),
});

/** Fields added after Milestone 1 have defaults, so older Pixeltipp-only saves still resume. */
const sessionStateSchema = z
  .object({
    schemaVersion: z.literal(1),
    sessionId: z.string().min(1),
    seed: z.number().int(),
    settings: z.object({
      mode: z.enum(['cooperative', 'teams', 'individual']),
      scoringEnabled: z.boolean(),
      participants: z.array(participantSchema).max(8),
      gameIds: z.array(gameIdSchema).min(1).default(['pixel']),
      difficulty: z.enum(['kids', 'family', 'adult']).default('family'),
      theme: z.enum(['all', 'generations']).default('all'),
      playMode: z.enum(['mixed', 'free']).default('mixed'),
      roundCount: z.number().int().positive().optional(),
    }),
    schedule: z.array(z.string().min(1)).max(500),
    rounds: z.array(
      z.object({
        questionId: z.string().min(1),
        gameId: gameIdSchema.default('pixel'),
        stageIndex: z.number().int().nonnegative(),
        guess: z.string().nullable().default(null),
        guessAccepted: z.boolean().default(false),
        choices: z.array(z.string().min(1)).default([]),
        selection: z.array(z.string().min(1)).default([]),
        observationDone: z.boolean().default(false),
        hintShown: z.boolean().default(false),
        timer: timerSchema.nullable().default(null),
        survey: surveySchema.nullable().default(null),
        auction: auctionSchema.nullable().default(null),
        vote: voteSchema.nullable().default(null),
        skipped: z.boolean(),
        completed: z.boolean(),
      }),
    ),
    currentRoundIndex: z.number().int().min(0),
    phase: z.enum(['intro', 'challenge', 'reveal', 'scoring', 'pick', 'summary']),
    paused: z.boolean(),
    awards: z.array(
      z.object({
        id: z.string().min(1),
        roundId: z.string().min(1),
        recipientId: z.string().min(1),
        points: z.number().int().min(0),
      }),
    ),
    completedAt: z.string().nullable(),
  })
  .refine(
    (state) =>
      state.rounds.length === state.schedule.length &&
      // Only free play may sit between rounds (or finish) with an empty schedule.
      (state.schedule.length > 0 ||
        (state.settings.playMode === 'free' &&
          (state.phase === 'pick' || state.phase === 'summary'))) &&
      state.currentRoundIndex < Math.max(1, state.schedule.length) &&
      (state.phase !== 'pick' || state.settings.playMode === 'free') &&
      state.rounds.every((round, index) => round.questionId === state.schedule[index]),
    'A mentett játék körei nem egyeznek az ütemtervvel.',
  );

/** Blocked storage (privacy modes, sandboxed frames) throws on access; the game then runs unsaved. */
function defaultStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function saveSession(
  state: SessionState,
  storage: Storage | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadSession(storage: Storage | null = defaultStorage()): SessionState | null {
  if (!storage) return null;
  try {
    const serialized = storage.getItem(STORAGE_KEY);
    if (!serialized) return null;
    const parsed = sessionStateSchema.safeParse(JSON.parse(serialized));
    if (!parsed.success) {
      storage.removeItem(STORAGE_KEY);
      return null;
    }
    const data = parsed.data;
    return {
      ...data,
      settings: { ...data.settings, roundCount: data.settings.roundCount ?? data.schedule.length },
      // A running timer that was not frozen on unload keeps only its saved elapsed time; it never
      // keeps counting while the page is closed, and the session always resumes paused.
      rounds: data.rounds.map((round) =>
        round.timer && round.timer.runningSince !== null
          ? { ...round, timer: { ...round.timer, runningSince: null } }
          : round,
      ),
      paused: data.phase !== 'summary' && data.phase !== 'pick',
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Storage may be unavailable entirely; the application remains playable in memory.
    }
    return null;
  }
}

export function clearSession(storage: Storage | null = defaultStorage()): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // Exiting remains possible when storage is unavailable.
  }
}
