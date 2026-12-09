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
