import type { ReactNode } from 'react';
import type { AssetRef, GameId, QuestionOf } from '../content/schemas';
import type { Participant, RoundProgress, SessionAction } from '../engine/session';

export type RoundViewProps<G extends GameId> = Readonly<{
  question: QuestionOf<G>;
  round: RoundProgress;
  /** `reveal` covers the scoring phase too: the solution stays on screen while points are given. */
  revealed: boolean;
  paused: boolean;
  dispatch: (action: SessionAction) => void;
  getAsset: (assetId: string) => AssetRef | undefined;
  /** Teams or players of the session; empty in cooperative play. */
  participants: readonly Participant[];
  scoringEnabled: boolean;
  /** Rendered at the end of the reveal panel (scoring controls, hints). */
  revealExtras?: ReactNode;
}>;

export type HostButton = Readonly<{
  id: string;
  label: string;
  action: SessionAction;
  variant: 'primary' | 'secondary';
  disabled?: boolean;
}>;

export type ChallengeControls = Readonly<{
  buttons: readonly HostButton[];
  /** What `Space` does during the challenge; `null` means nothing. */
  spaceAction: SessionAction | null;
  hint: string;
}>;
