import { useState, type CSSProperties } from 'react';
import { catalog } from '../content/catalog';
import type { GameId, Question } from '../content/schemas';
import {
  countAvailableRounds,
  type ContentTheme,
  type DifficultyFilter,
} from '../engine/scheduler';
import {
  DEFAULT_ROUND_COUNT,
  ROUND_COUNT_OPTIONS,
  type SessionMode,
  type SessionSettings,
} from '../engine/session';
import { PLAYABLE_GAME_IDS, getGameDefinition } from '../games/registry';
import { PARTICIPANT_COLORS, ROSTER, buildParticipants, defaultNames } from './participants';

type SetupScreenProps = Readonly<{
  onBack: () => void;
  onStart: (settings: SessionSettings) => void;
  questions?: readonly Question[];
}>;

const DIFFICULTIES: ReadonlyArray<{ id: DifficultyFilter; label: string; detail: string }> = [
  { id: 'kids', label: 'Gyerek', detail: 'Könnyű kérdések' },
  { id: 'family', label: 'Családi', detail: 'Vegyesen, mindenkinek' },
  { id: 'adult', label: 'Felnőtt', detail: 'Nehezebb kérdések' },
];

const MODES: ReadonlyArray<{ id: SessionMode; icon: string; label: string; detail: string }> = [
  { id: 'cooperative', icon: '🤝', label: 'Közös játék', detail: 'Együtt, pontok nélkül.' },
  { id: 'teams', icon: '🏆', label: 'Csapatok', detail: '2–4 csapat.' },
  { id: 'individual', icon: '🙋', label: 'Egyéni', detail: '2–8 játékos.' },
];

export function SetupScreen({ onBack, onStart, questions = catalog.questions }: SetupScreenProps) {
  const [mode, setMode] = useState<SessionMode>('cooperative');
  const [scoringEnabled, setScoringEnabled] = useState(false);
  const [names, setNames] = useState<Record<'teams' | 'individual', string[]>>({
    teams: defaultNames('teams', 2),
    individual: defaultNames('individual', 3),
  });
  const [gameIds, setGameIds] = useState<readonly GameId[]>(PLAYABLE_GAME_IDS);
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('family');
  const [roundCount, setRoundCount] = useState<number>(DEFAULT_ROUND_COUNT);
  const [freePlay, setFreePlay] = useState(false);
  const [theme, setTheme] = useState<ContentTheme>('all');

  const filter = { gameIds, difficulty, theme };
  const available = countAvailableRounds(questions, filter);
  const plannedRounds = Math.min(roundCount, available);
  const canStart = plannedRounds > 0;
  const shortened = !freePlay && available < roundCount;
  const allSelected = gameIds.length === PLAYABLE_GAME_IDS.length;

  const chooseMode = (nextMode: SessionMode) => {
    setMode(nextMode);
    if (nextMode === 'cooperative') setScoringEnabled(false);
  };

  const updateNames = (update: (current: string[]) => string[]) => {
    if (mode === 'cooperative') return;
    setNames((current) => ({ ...current, [mode]: update(current[mode]) }));
  };

  const toggleGame = (gameId: GameId) =>
    setGameIds((current) =>
      current.includes(gameId)
        ? current.filter((id) => id !== gameId)
        : PLAYABLE_GAME_IDS.filter((id) => id === gameId || current.includes(id)),
    );

  const start = () => {
    if (!canStart) return;
    const participants = mode === 'cooperative' ? [] : buildParticipants(mode, names[mode]);

    onStart({
      mode,
      scoringEnabled: mode !== 'cooperative' && scoringEnabled,
      participants,
      gameIds,
      difficulty,
      theme,
      playMode: freePlay ? 'free' : 'mixed',
      roundCount: freePlay ? available : plannedRounds,
    });
  };

  let availabilityNote: string;
  if (gameIds.length === 0) {
    availabilityNote = 'Válasszatok legalább egy játékot!';
  } else if (available === 0) {
    availabilityNote =
      theme === 'generations'
        ? 'A választott játékokban nincs Generációk-kérdés ezen a szinten. Válasszatok mást!'
        : 'Ezzel a nehézséggel nincs kérdés a választott játékokhoz. Próbáljátok a Családi szintet!';
  } else if (freePlay) {
    availabilityNote = `Szabad játék: minden kör előtt ti választotok játékot (${available} kérdés).`;
  } else if (available < roundCount) {
    availabilityNote = `Most csak ${available} különböző kérdés jut, ezért ${available} körös lesz a játék. Több játékkal vagy a Családi szinttel hosszabb is lehet.`;
  } else {
    availabilityNote = `${available} különböző kérdés közül sorsolunk, egyik sem ismétlődik.`;
  }

  return (
    <section className="tv-stage setup-screen" aria-labelledby="setup-title">
      <header className="game-header">
        <button className="icon-button" type="button" onClick={onBack}>
          <span aria-hidden="true">‹</span> Vissza
        </button>
        <p>
          {gameIds.length} játék · {freePlay ? 'szabad játék' : `${plannedRounds} kör`}
        </p>
        <span className="header-chip">Egy képernyő</span>
      </header>

      <div className="setup-content">
        <div className="setup-heading">
          <p className="eyebrow">Játék előkészítése</p>
          <h1 id="setup-title" className="screen-title">
            Állítsátok össze a játékot!
          </h1>
          <p>A tippeket hangosan mondjátok; semmit sem kell begépelni.</p>
        </div>

        <div className="setup-grid">
          <fieldset className="setup-section">
            <legend>Játékok</legend>
            <div className="game-tile-grid">
              {PLAYABLE_GAME_IDS.map((gameId) => {
                const game = getGameDefinition(gameId);
                const selected = gameIds.includes(gameId);
                const count = countAvailableRounds(questions, { ...filter, gameIds: [gameId] });
                return (
                  <button
                    key={gameId}
                    type="button"
                    className={`game-tile ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => toggleGame(gameId)}
                  >
                    <span className="game-tile-icon" aria-hidden="true">
                      {game.icon}
                    </span>
                    <strong>{game.labelHu}</strong>
                    <small>{count > 0 ? `${count} kérdés` : 'Most nincs kérdés'}</small>
                    <span className="game-tile-check" aria-hidden="true">
                      {selected ? '✓' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="setup-inline-options">
              <button
                type="button"
                className="chip-toggle"
                onClick={() => setGameIds(allSelected ? [] : PLAYABLE_GAME_IDS)}
              >
                {allSelected ? 'Egyik sem' : 'Mindegyik'}
              </button>
              <button
                type="button"
                className={`chip-toggle ${theme === 'generations' ? 'is-selected' : ''}`}
                aria-pressed={theme === 'generations'}
                onClick={() => setTheme(theme === 'generations' ? 'all' : 'generations')}
              >
                <span aria-hidden="true">📼</span> Csak Generációk-kérdések
              </button>
            </div>
          </fieldset>

          <div className="setup-column">
            <fieldset className="setup-section">
              <legend>Nehézség</legend>
              <div className="segmented">
                {DIFFICULTIES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={difficulty === option.id ? 'is-selected' : ''}
                    aria-pressed={difficulty === option.id}
                    onClick={() => setDifficulty(option.id)}
                  >
                    <strong>{option.label}</strong>
                    <small>{option.detail}</small>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="setup-section">
              <legend>Játék hossza</legend>
              <div className="segmented">
                {ROUND_COUNT_OPTIONS.map((count) => {
                  const selected = !freePlay && roundCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      className={selected ? 'is-selected' : ''}
                      aria-pressed={selected}
                      onClick={() => {
                        setRoundCount(count);
                        setFreePlay(false);
                      }}
                    >
                      <strong>{count} kör</strong>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={freePlay ? 'is-selected' : ''}
                  aria-pressed={freePlay}
                  aria-label="Szabad játék"
                  onClick={() => setFreePlay(true)}
                >
                  <strong>Szabad</strong>
                  <small>körönként</small>
                </button>
              </div>
            </fieldset>

            <fieldset className="setup-section">
              <legend>Játékmód</legend>
              <div className="mode-grid">
                {MODES.map((option) => (
                  <button
                    key={option.id}
                    className={`mode-card ${mode === option.id ? 'is-selected' : ''}`}
                    type="button"
                    aria-pressed={mode === option.id}
                    onClick={() => chooseMode(option.id)}
                  >
                    <span className="mode-icon" aria-hidden="true">
                      {option.icon}
                    </span>
                    <strong>{option.label}</strong>
                    <span>{option.detail}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            {mode !== 'cooperative' ? (
              <div className="team-settings">
                <ul className="participant-list" aria-label="Résztvevők">
                  {names[mode].map((name, index) => {
                    const label = `${index + 1}. ${ROSTER[mode].noun} neve`;
                    return (
                      <li
                        key={index}
                        style={{ '--team-color': PARTICIPANT_COLORS[index] } as CSSProperties}
                      >
                        <input
                          aria-label={label}
                          value={name}
                          maxLength={24}
                          onChange={(event) =>
                            updateNames((current) =>
                              current.map((value, i) => (i === index ? event.target.value : value)),
                            )
                          }
                        />
                        {names[mode].length > ROSTER[mode].min ? (
                          <button
                            type="button"
                            aria-label={`${name.trim() || label} törlése`}
                            onClick={() =>
                              updateNames((current) => current.filter((_, i) => i !== index))
                            }
                          >
                            ×
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                  {names[mode].length < ROSTER[mode].max ? (
                    <li className="participant-add">
                      <button
                        type="button"
                        onClick={() =>
                          updateNames((current) => [
                            ...current,
                            `${current.length + 1}. ${ROSTER[mode].noun}`,
                          ])
                        }
                      >
                        + Új {ROSTER[mode].noun}
                      </button>
                    </li>
                  ) : null}
                </ul>
                <label className="score-toggle">
                  <input
                    type="checkbox"
                    checked={scoringEnabled}
                    onChange={(event) => setScoringEnabled(event.target.checked)}
                  />
                  <span>
                    <strong>Pontozás bekapcsolása</strong>
                    <small>A pontokat mindig a műsorvezető adja.</small>
                  </span>
                </label>
              </div>
            ) : null}
          </div>
        </div>

        <div className="setup-footer">
          <p className={`setup-note ${canStart && !shortened ? '' : 'is-warning'}`} role="status">
            <span aria-hidden="true">{canStart && !shortened ? '💡' : '⚠️'}</span>
            {availabilityNote}
          </p>
          <button
            className="primary-button setup-start"
            type="button"
            disabled={!canStart}
            onClick={start}
          >
            Játék indítása{canStart && shortened ? ` (${plannedRounds} kör)` : ''}
          </button>
        </div>
      </div>
    </section>
  );
}
