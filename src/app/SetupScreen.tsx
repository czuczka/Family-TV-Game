import { useState } from 'react';
import type { SessionSettings } from '../engine/session';

type SetupScreenProps = Readonly<{
  onBack: () => void;
  onStart: (settings: SessionSettings) => void;
}>;

export function SetupScreen({ onBack, onStart }: SetupScreenProps) {
  const [mode, setMode] = useState<'cooperative' | 'teams'>('cooperative');
  const [scoringEnabled, setScoringEnabled] = useState(false);
  const [teamOne, setTeamOne] = useState('1. csapat');
  const [teamTwo, setTeamTwo] = useState('2. csapat');

  const chooseMode = (nextMode: 'cooperative' | 'teams') => {
    setMode(nextMode);
    if (nextMode === 'cooperative') setScoringEnabled(false);
  };

  const start = () => {
    const participants =
      mode === 'teams'
        ? [
            { id: 'team-one', name: teamOne.trim() || '1. csapat', color: '#ffd447' },
            { id: 'team-two', name: teamTwo.trim() || '2. csapat', color: '#65e0c2' },
          ]
        : [];

    onStart({ mode, scoringEnabled: mode === 'teams' && scoringEnabled, participants });
  };

  return (
    <section className="tv-stage setup-screen" aria-labelledby="setup-title">
      <header className="game-header">
        <button className="icon-button" type="button" onClick={onBack}>
          <span aria-hidden="true">‹</span> Vissza
        </button>
        <p>Pixeltipp · 5 kör</p>
        <span className="header-chip">Egy képernyő</span>
      </header>

      <div className="setup-content">
        <div className="setup-heading">
          <p className="eyebrow">Játék előkészítése</p>
          <h1 id="setup-title" className="screen-title">
            Hogyan játszotok?
          </h1>
          <p>Válasszatok egy egyszerű, mindenki számára látható játékmódot.</p>
        </div>

        <div className="mode-grid" aria-label="Játékmód">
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
            <span>Együtt fejtitek meg mind az öt képet, pontok nélkül.</span>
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
            <span>A műsorvezető kézzel oszthat 50 vagy 100 pontot.</span>
          </button>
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
        ) : (
          <div className="setup-note">
            <span aria-hidden="true">💡</span>
            <p>A tippeket hangosan mondjátok; semmit sem kell begépelni.</p>
          </div>
        )}

        <button className="primary-button setup-start" type="button" onClick={start}>
          Játék indítása
        </button>
      </div>
    </section>
  );
}
