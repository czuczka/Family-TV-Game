import { useState } from 'react';
import { catalog } from '../content/catalog';
import type { GameId, Question } from '../content/schemas';
import {
  countAvailableRounds,
  type ContentTheme,
  type DifficultyFilter,
} from '../engine/scheduler';
import { DEFAULT_ROUND_COUNT, ROUND_COUNT_OPTIONS, type SessionSettings } from '../engine/session';
import { PLAYABLE_GAME_IDS, getGameDefinition } from '../games/registry';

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

export function SetupScreen({ onBack, onStart, questions = catalog.questions }: SetupScreenProps) {
  const [mode, setMode] = useState<'cooperative' | 'teams'>('cooperative');
  const [scoringEnabled, setScoringEnabled] = useState(false);
  const [teamOne, setTeamOne] = useState('1. csapat');
  const [teamTwo, setTeamTwo] = useState('2. csapat');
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

  const chooseMode = (nextMode: 'cooperative' | 'teams') => {
    setMode(nextMode);
    if (nextMode === 'cooperative') setScoringEnabled(false);
  };

  const toggleGame = (gameId: GameId) =>
    setGameIds((current) =>
      current.includes(gameId)
        ? current.filter((id) => id !== gameId)
        : PLAYABLE_GAME_IDS.filter((id) => id === gameId || current.includes(id)),
    );

  const start = () => {
    if (!canStart) return;
    const participants =
      mode === 'teams'
        ? [
            { id: 'team-one', name: teamOne.trim() || '1. csapat', color: '#ffd447' },
            { id: 'team-two', name: teamTwo.trim() || '2. csapat', color: '#65e0c2' },
          ]
        : [];

    onStart({
      mode,
      scoringEnabled: mode === 'teams' && scoringEnabled,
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
                <button
                  className={`mode-card ${mode === 'cooperative' ? 'is-selected' : ''}`}
                  type="button"
                  aria-pressed={mode === 'cooperative'}
                  onClick={() => chooseMode('cooperative')}
                >
                  <span className="mode-icon" aria-hidden="true">
                    🤝
                  </span>
                  <strong>Közös játék</strong>
                  <span>Együtt, pontok nélkül.</span>
                </button>
                <button
                  className={`mode-card ${mode === 'teams' ? 'is-selected' : ''}`}
                  type="button"
                  aria-pressed={mode === 'teams'}
                  onClick={() => chooseMode('teams')}
                >
                  <span className="mode-icon" aria-hidden="true">
                    🏆
                  </span>
                  <strong>Két csapat</strong>
                  <span>Kézi pontozással.</span>
                </button>
              </div>
            </fieldset>
          </div>
        </div>

        {mode === 'teams' ? (
          <div className="team-settings">
            <label>
              Sárga csapat neve
              <input
                value={teamOne}
                maxLength={24}
                onChange={(event) => setTeamOne(event.target.value)}
              />
            </label>
            <label>
              Türkiz csapat neve
              <input
                value={teamTwo}
                maxLength={24}
                onChange={(event) => setTeamTwo(event.target.value)}
              />
            </label>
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
