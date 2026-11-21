import { z } from 'zod';
import type { SessionState } from '../engine/session';

const STORAGE_KEY = 'csaladi-vetelkedo.session.v1';

const participantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  color: z.string().min(1),
});

const sessionStateSchema = z.object({
  schemaVersion: z.literal(1),
  sessionId: z.string().min(1),
  seed: z.number().int(),
  settings: z.object({
    mode: z.enum(['cooperative', 'teams']),
    scoringEnabled: z.boolean(),
    participants: z.array(participantSchema),
  }),
  schedule: z.array(z.string().min(1)).length(5),
  rounds: z
    .array(
      z.object({
        questionId: z.string().min(1),
        stageIndex: z.number().int().nonnegative(),
        guess: z.string().nullable().default(null),
        guessAccepted: z.boolean().default(false),
        skipped: z.boolean(),
        completed: z.boolean(),
      }),
    )
    .length(5),
  currentRoundIndex: z.number().int().min(0).max(4),
  phase: z.enum(['intro', 'challenge', 'reveal', 'scoring', 'summary']),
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
});

export function saveSession(state: SessionState, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadSession(storage: Storage = localStorage): SessionState | null {
  try {
    const serialized = storage.getItem(STORAGE_KEY);
    if (!serialized) return null;
    const parsed = sessionStateSchema.safeParse(JSON.parse(serialized));
    if (!parsed.success) {
      storage.removeItem(STORAGE_KEY);
      return null;
    }
    return {
      ...(parsed.data as SessionState),
      paused: parsed.data.phase === 'summary' ? false : true,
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

export function clearSession(storage: Storage = localStorage): void {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Exiting remains possible when storage is unavailable.
  }
}
