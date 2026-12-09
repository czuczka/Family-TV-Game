import { useCallback, useEffect, useState } from 'react';
import { catalog } from '../content/catalog';
import {
  createSession,
  sessionReducer,
  type SessionAction,
  type SessionSettings,
  type SessionState,
} from '../engine/session';
import type { AudioEngine } from '../services/audio';
import { clearSession, loadSession, saveSession } from '../services/sessionStorage';
import { ErrorBoundary } from './ErrorBoundary';
import { HomeScreen } from './HomeScreen';
import { PreferencesProvider } from './PreferencesProvider';
import { SessionScreen } from './SessionScreen';
import { SettingsScreen } from './SettingsPanel';
import { SetupScreen } from './SetupScreen';

type View = 'home' | 'setup' | 'settings' | 'session';

/**
 * A save is only resumable if it is unfinished and every scheduled question still exists in the
 * bundled content. Anything else is discarded rather than offered.
 */
function loadPlayableSession(): SessionState | null {
  const saved = loadSession();
  if (!saved) return null;
  const playable =
    saved.phase !== 'summary' &&
    saved.rounds.every((round) => catalog.findQuestion(round.questionId)?.gameId === round.gameId);
  if (!playable) clearSession();
  return playable ? saved : null;
}

export function App({ audio }: Readonly<{ audio?: AudioEngine }>) {
  return (
    <PreferencesProvider audio={audio}>
      <AppScreens />
    </PreferencesProvider>
  );
}

function AppScreens() {
  const [view, setView] = useState<View>('home');
  const [session, setSession] = useState<SessionState | null>(null);
  const [savedSession, setSavedSession] = useState<SessionState | null>(loadPlayableSession);

  useEffect(() => {
    if (!session) return;
    saveSession(session);
  }, [session]);

  const dispatch = useCallback((action: SessionAction) => {
    setSession((current) => (current ? sessionReducer(current, action) : current));
  }, []);

  useEffect(() => {
    if (!session || session.phase === 'summary') return;
    // Freeze timers when the page goes away, so observation time is never lost or gained.
    const onPageHide = () => saveSession(sessionReducer(session, { type: 'PAUSE' }));
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') dispatch({ type: 'PAUSE' });
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [dispatch, session]);

  const startSession = (settings: SessionSettings) => {
    let nextSession: SessionState;
    try {
      nextSession = createSession(settings, catalog.questions);
    } catch {
      return;
    }
    clearSession();
    setSession(nextSession);
    setSavedSession(nextSession);
    setView('session');
  };

  const discardSession = () => {
    clearSession();
    setSession(null);
    setSavedSession(null);
  };

  const exitSession = () => {
    discardSession();
    setView('home');
  };

  const resumeSession = () => {
    if (!savedSession) return;
    setSession(savedSession);
    setView('session');
  };

  return (
    <main className="app-shell">
      {view === 'home' ? (
        <HomeScreen
          canResume={savedSession !== null}
          onResume={resumeSession}
          onStart={() => setView('setup')}
          onSettings={() => setView('settings')}
        />
      ) : null}
      {view === 'settings' ? <SettingsScreen onBack={() => setView('home')} /> : null}
      {view === 'setup' ? (
        <SetupScreen onBack={() => setView('home')} onStart={startSession} />
      ) : null}
      {view === 'session' && session ? (
        <ErrorBoundary onReset={exitSession}>
          <SessionScreen
            state={session}
            dispatch={dispatch}
            onExit={exitSession}
            onPlayAgain={() => {
              discardSession();
              setView('setup');
            }}
          />
        </ErrorBoundary>
      ) : null}
    </main>
  );
}
