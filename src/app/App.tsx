import { useCallback, useEffect, useState } from 'react';
import type { ContentCatalog } from '../content/catalog';
import {
  createSession,
  sessionReducer,
  type SessionAction,
  type SessionSettings,
  type SessionState,
} from '../engine/session';
import type { AudioEngine } from '../services/audio';
import type { PhotoLibrary } from '../services/photoLibrary';
import { clearSession, loadSession, saveSession } from '../services/sessionStorage';
import { ContentProvider } from './ContentProvider';
import { ContentScreen } from './ContentScreen';
import { useContentLibrary } from './contentContext';
import { ErrorBoundary } from './ErrorBoundary';
import { HomeScreen } from './HomeScreen';
import { PreferencesProvider } from './PreferencesProvider';
import { SessionScreen } from './SessionScreen';
import { SettingsScreen } from './SettingsPanel';
import { SetupScreen } from './SetupScreen';

type View = 'home' | 'setup' | 'settings' | 'content' | 'session';

/**
 * A save is only resumable if it is unfinished and every scheduled question still exists in an
 * installed pack (enabled or not). Anything else is discarded rather than offered.
 */
function isPlayable(saved: SessionState, catalog: ContentCatalog): boolean {
  return (
    saved.phase !== 'summary' &&
    saved.rounds.every((round) => catalog.findQuestion(round.questionId)?.gameId === round.gameId)
  );
}

function loadPlayableSession(catalog: ContentCatalog): SessionState | null {
  const saved = loadSession();
  if (!saved) return null;
  const playable = isPlayable(saved, catalog);
  if (!playable) clearSession();
  return playable ? saved : null;
}

export function App({
  audio,
  photoLibrary,
}: Readonly<{ audio?: AudioEngine; photoLibrary?: PhotoLibrary }>) {
  return (
    <PreferencesProvider audio={audio}>
      <ContentProvider photoLibrary={photoLibrary}>
        <AppScreens />
      </ContentProvider>
    </PreferencesProvider>
  );
}

function AppScreens() {
  const { catalog } = useContentLibrary();
  const [view, setView] = useState<View>('home');
  const [session, setSession] = useState<SessionState | null>(null);
  const [savedSession, setSavedSession] = useState<SessionState | null>(() =>
    loadPlayableSession(catalog),
  );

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

  // A custom pack may have been deleted since the save was made.
  const canResume = savedSession !== null && isPlayable(savedSession, catalog);

  const resumeSession = () => {
    if (!savedSession || !canResume) return;
    setSession(savedSession);
    setView('session');
  };

  return (
    <main className="app-shell">
      {view === 'home' ? (
        <HomeScreen
          canResume={canResume}
          onResume={resumeSession}
          onStart={() => setView('setup')}
          onSettings={() => setView('settings')}
          onContent={() => setView('content')}
        />
      ) : null}
      {view === 'settings' ? <SettingsScreen onBack={() => setView('home')} /> : null}
      {view === 'content' ? <ContentScreen onBack={() => setView('home')} /> : null}
      {view === 'setup' ? (
        <SetupScreen
          onBack={() => setView('home')}
          onStart={startSession}
          questions={catalog.questions}
        />
      ) : null}
      {view === 'session' && session ? (
        <ErrorBoundary onReset={exitSession}>
          <SessionScreen
            content={catalog}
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
