import { useCallback, useEffect, useState } from 'react';
import { pixelQuestions } from '../content/pixelContent';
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

export function App() {
  const [view, setView] = useState<View>('home');
  const [session, setSession] = useState<SessionState | null>(null);
  const [savedSession, setSavedSession] = useState<SessionState | null>(() => loadSession());

  useEffect(() => {
    if (!session) return;
    saveSession(session);
  }, [session]);

  const dispatch = useCallback((action: SessionAction) => {
    setSession((current) => (current ? sessionReducer(current, action) : current));
  }, []);

  const startSession = (settings: SessionSettings) => {
    clearSession();
    const nextSession = createSession(settings, pixelQuestions);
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
