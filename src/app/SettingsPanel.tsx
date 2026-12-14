import type { MotionPreference } from '../services/preferences';
import { ImageCredits } from './ImageCredits';
import { usePreferences } from './preferencesContext';

const MOTION_OPTIONS: ReadonlyArray<{ id: MotionPreference; label: string }> = [
  { id: 'system', label: 'Rendszer szerint' },
  { id: 'reduced', label: 'Kevesebb mozgás' },
  { id: 'full', label: 'Teljes animáció' },
];

/** Shared by the home settings screen and the pause dialog. */
export function SettingsPanel({ compact = false }: Readonly<{ compact?: boolean }>) {
  const { preferences, update, audio, fullscreen, voiceAvailable } = usePreferences();
  const volumePercent = Math.round(preferences.volume * 100);

  return (
    <div className={`settings-panel ${compact ? 'is-compact' : ''}`}>
      <fieldset className="settings-group">
        <legend>Hang</legend>
        <label className="settings-switch">
          <input
            type="checkbox"
            checked={preferences.soundEnabled}
            onChange={(event) => update({ soundEnabled: event.target.checked })}
          />
          <span>Hangeffektek</span>
        </label>
        <label className="settings-range">
          <span>Hangerő: {volumePercent}%</span>
          <input
            type="range"
            min={0}
            max={100}
            step={10}
            value={volumePercent}
            disabled={!preferences.soundEnabled}
            onChange={(event) => update({ volume: Number(event.target.value) / 100 })}
          />
        </label>
        <button
          className="secondary-button"
          type="button"
          disabled={!preferences.soundEnabled || !audio.supported}
          onClick={() => {
            audio.unlock();
            audio.play('test');
          }}
        >
          Hangpróba
        </button>
        {audio.supported ? null : (
          <p className="settings-note">
            Ez a böngésző nem tud hangot lejátszani; a játék hang nélkül is teljes.
          </p>
        )}
      </fieldset>

      {compact ? null : (
        <fieldset className="settings-group">
          <legend>Mozgás</legend>
          <div className="settings-segments" role="group" aria-label="Animációk">
            {MOTION_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={preferences.motion === option.id}
                onClick={() => update({ motion: option.id })}
              >
                {option.label}
              </button>
            ))}
          </div>
          <label className="settings-switch">
            <input
              type="checkbox"
              checked={preferences.showWheel}
              onChange={(event) => update({ showWheel: event.target.checked })}
            />
            <span>Játékválasztó forgó a körök előtt</span>
          </label>
        </fieldset>
      )}

      <fieldset className="settings-group">
        <legend>Képernyő</legend>
        <label className="settings-switch">
          <input
            type="checkbox"
            checked={preferences.highContrast}
            onChange={(event) => update({ highContrast: event.target.checked })}
          />
          <span>Erősebb kontraszt</span>
        </label>
        {fullscreen.supported ? (
          <button className="secondary-button" type="button" onClick={fullscreen.toggle}>
            {fullscreen.active ? 'Kilépés a teljes képernyőből' : 'Teljes képernyő'}
          </button>
        ) : (
          <p className="settings-note">
            A teljes képernyő itt nem érhető el; a böngésző saját gombjával (például F11) is
            bekapcsolható.
          </p>
        )}
      </fieldset>

      {compact ? null : (
        <fieldset className="settings-group">
          <legend>Felolvasás</legend>
          <label className="settings-switch">
            <input
              type="checkbox"
              checked={preferences.speechEnabled && voiceAvailable}
              disabled={!voiceAvailable}
              onChange={(event) => update({ speechEnabled: event.target.checked })}
            />
            <span>Játékleírás felolvasása</span>
          </label>
          {voiceAvailable ? null : (
            <p className="settings-note">Ezen a gépen nincs magyar felolvasóhang.</p>
          )}
        </fieldset>
      )}
    </div>
  );
}

export function SettingsScreen({ onBack }: Readonly<{ onBack: () => void }>) {
  return (
    <section className="tv-stage settings-screen" aria-labelledby="settings-title">
      <header className="game-header">
        <button className="icon-button" type="button" onClick={onBack}>
          Vissza
        </button>
        <p>Beállítások</p>
      </header>
      <div className="settings-content">
        <h1 id="settings-title" className="screen-title">
          Beállítások
        </h1>
        <SettingsPanel />
        <p className="settings-keys">
          Billentyűk: <kbd>Szóköz</kbd> fő művelet · <kbd>Esc</kbd> szünet · <kbd>M</kbd> némítás ·{' '}
          <kbd>F</kbd> teljes képernyő
        </p>
        <ImageCredits />
      </div>
      <footer className="host-bar">
        <span />
        <p>A beállításokat ez a böngésző megjegyzi.</p>
        <button className="primary-button" type="button" onClick={onBack}>
          Kész
        </button>
      </footer>
    </section>
  );
}
