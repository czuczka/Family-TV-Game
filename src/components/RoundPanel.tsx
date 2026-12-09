import type { ReactNode } from 'react';

type RoundPanelProps = Readonly<{
  revealed: boolean;
  label: string;
  title: ReactNode;
  children?: ReactNode;
}>;

/** Right-hand side panel shared by every game: the task during play, the solution on reveal. */
export function RoundPanel({ revealed, label, title, children }: RoundPanelProps) {
  return (
    <aside className={`round-panel ${revealed ? 'is-revealed' : ''}`}>
      <p className="panel-label">{label}</p>
      <h1>{title}</h1>
      {children}
    </aside>
  );
}

export function Explanation({ text }: Readonly<{ text?: string }>) {
  return text ? <p className="reveal-explanation">{text}</p> : null;
}

/** The optional host hint; rendered only once the host asked for it. */
export function HintCard({ text, shown }: Readonly<{ text?: string; shown: boolean }>) {
  if (!text || !shown) return null;
  return (
    <p className="hint-card" role="status">
      <span>💡 Segítség</span>
      {text}
    </p>
  );
}

/** Alternative accepted answers, shown only on reveal so the host can accept close guesses. */
export function AcceptedAnswers({ aliases }: Readonly<{ aliases: readonly string[] }>) {
  if (aliases.length === 0) return null;
  return (
    <p className="accepted-answers">
      Ez is jó válasz: <strong>{aliases.join(' · ')}</strong>
    </p>
  );
}

function sourceLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const page = decodeURIComponent(parsed.pathname.split('/').pop() ?? '').replace(/_/g, ' ');
    return page ? `${parsed.hostname} – ${page}` : parsed.hostname;
  } catch {
    return url;
  }
}

/** Secondary details area: sources never compete with the answer for attention. */
export function SourceList({ sources }: Readonly<{ sources?: readonly string[] }>) {
  if (!sources || sources.length === 0) return null;
  return (
    <details className="source-list">
      <summary>Források ({sources.length})</summary>
      <ul>
        {sources.map((url) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noreferrer">
              {sourceLabel(url)}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
