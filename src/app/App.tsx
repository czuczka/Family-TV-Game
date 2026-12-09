import { useCallback, useEffect, useState } from 'react';
import { catalog } from '../content/catalog';
import {
  createSession,
  sessionReducer,
  type SessionAction,
  type SessionSettings,
  type SessionState,
} from '../engine/session';
import { clearSession, loadSession, saveSession } from '../services/sessionStorage';
import { HomeScreen } from './HomeScreen';
import { SessionScreen } from './SessionScreen';
import { SetupScreen } from './SetupScreen';

type View = 'home' | 'setup' | 'session';

/** A save is only resumable if every scheduled question still exists in the bundled content. */
function loadPlayableSession(): SessionState | null {
  const saved = loadSession();
  if (!saved) return null;
  const playable = saved.rounds.every(
    (round) => catalog.findQuestion(round.questionId)?.gameId === round.gameId,
  );
  if (!playable) clearSession();
  return playable ? saved : null;
}

export function App() {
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

  const exitSession = () => {
    clearSession();
    setSession(null);
    setSavedSession(null);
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
        />
      ) : null}
      {view === 'setup' ? (
        <SetupScreen onBack={() => setView('home')} onStart={startSession} />
      ) : null}
      {view === 'session' && session ? (
        <SessionScreen
          state={session}
          dispatch={dispatch}
          onExit={exitSession}
          onPlayAgain={() => {
            clearSession();
            setSession(null);
            setSavedSession(null);
            setView('setup');
          }}
        />
      ) : null}
    </main>
  );
}
