import type { Participant } from '../engine/session';

/** Distinct, high-contrast team colours; names are always shown next to them. */
export const PARTICIPANT_COLORS = [
  '#ffd447',
  '#65e0c2',
  '#ff8fab',
  '#8fb8ff',
  '#c39bff',
  '#ffb86b',
  '#9be56b',
  '#f0f0f0',
] as const;

export const ROSTER = {
  teams: { min: 2, max: 4, noun: 'csapat', idPrefix: 'team' },
  individual: { min: 2, max: 8, noun: 'játékos', idPrefix: 'player' },
} as const;

export const defaultNames = (mode: 'teams' | 'individual', count: number) =>
  Array.from({ length: count }, (_, index) => `${index + 1}. ${ROSTER[mode].noun}`);

export function buildParticipants(
  mode: 'teams' | 'individual',
  names: readonly string[],
): Participant[] {
  const { idPrefix, noun } = ROSTER[mode];
  return names.map((name, index) => ({
    id: `${idPrefix}-${index + 1}`,
    name: name.trim() || `${index + 1}. ${noun}`,
    color: PARTICIPANT_COLORS[index % PARTICIPANT_COLORS.length],
  }));
}
