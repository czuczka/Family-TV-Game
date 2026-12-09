import { useCallback, useState, type CSSProperties, type FormEvent } from 'react';
import { Countdown } from '../../components/Countdown';
import { RoundPanel } from '../../components/RoundPanel';
import {
  canBid,
  canPass,
  getActiveBidder,
  getHighBid,
  getMinimumBid,
  isCompetitiveAuction,
  type AuctionState,
} from '../../engine/auction';
import type { Participant, SessionAction } from '../../engine/session';
import type { RoundViewProps } from '../types';

type Dispatch = (action: SessionAction) => void;

function TargetDial({
  auction,
  paused,
  dispatch,
  label,
}: Readonly<{ auction: AuctionState; paused: boolean; dispatch: Dispatch; label: string }>) {
  const minimum = isCompetitiveAuction(auction) ? getMinimumBid(auction) : auction.minBid;
  return (
    <div className="auction-dial" role="group" aria-label={label}>
      <button
        type="button"
        aria-label="Eggyel kevesebb"
        disabled={paused || auction.target <= minimum}
        onClick={() => dispatch({ type: 'AUCTION_ADJUST', delta: -1 })}
      >
        −
      </button>
      <strong aria-live="polite">{auction.target}</strong>
      <button
        type="button"
        aria-label="Eggyel több"
        disabled={paused || auction.target >= auction.maxBid}
        onClick={() => dispatch({ type: 'AUCTION_ADJUST', delta: 1 })}
      >
        +
      </button>
    </div>
  );
}

function Bidding({
  auction,
  participants,
  paused,
  dispatch,
}: Readonly<{
  auction: AuctionState;
  participants: readonly Participant[];
  paused: boolean;
  dispatch: Dispatch;
}>) {
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? id;
  const active = getActiveBidder(auction);
  const high = getHighBid(auction);

  return (
    <div className="auction-bidding">
      <ol className="auction-bidders" aria-label="Licitálók">
        {auction.order.map((id) => {
          const participant = participants.find((p) => p.id === id);
          const passed = auction.passed.includes(id);
          const lastBid = [...auction.bids].reverse().find((bid) => bid.participantId === id);
          let status = 'Vár';
          if (passed) status = 'Passzolt';
          else if (high?.participantId === id) status = `Legmagasabb: ${high.amount}`;
          else if (lastBid) status = `Utolsó licit: ${lastBid.amount}`;
          return (
            <li
              key={id}
              className={`${id === active ? 'is-active' : ''} ${passed ? 'is-passed' : ''}`}
              style={{ '--team-color': participant?.color } as CSSProperties}
            >
              <strong>
                {id === active ? <span aria-hidden="true">▶ </span> : null}
                {nameOf(id)}
              </strong>
              <small>{status}</small>
            </li>
          );
        })}
      </ol>
      {active ? (
        <div className="auction-turn">
          <p>
            <strong>{nameOf(active)}</strong> következik. Hány választ vállaltok?
          </p>
          <TargetDial auction={auction} paused={paused} dispatch={dispatch} label="Licit" />
          <div className="auction-turn-actions">
            <button
              className="secondary-button"
              type="button"
              disabled={paused || !canPass(auction)}
              onClick={() => dispatch({ type: 'AUCTION_PASS' })}
            >
              Passz
            </button>
            <button
              className="primary-button"
              type="button"
              disabled={paused || !canBid(auction)}
              onClick={() => dispatch({ type: 'AUCTION_BID' })}
            >
              Licit: {auction.target}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Counting({
  auction,
  timer,
  paused,
  dispatch,
}: Readonly<{
  auction: AuctionState;
  timer: RoundViewProps<'auction'>['round']['timer'];
  paused: boolean;
  dispatch: Dispatch;
}>) {
  const [note, setNote] = useState('');
  const onExpire = useCallback(() => dispatch({ type: 'AUCTION_FINISH' }), [dispatch]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    dispatch({ type: 'AUCTION_COUNT', note });
    setNote('');
  };
  const notes = auction.notes.filter(Boolean);

  return (
    <div className="auction-counting">
      {timer ? <Countdown timer={timer} paused={paused} onExpire={onExpire} /> : null}
      <p className="auction-counter" aria-live="polite">
        <strong>{auction.count}</strong>
        <span>/ {auction.target} jó válasz</span>
      </p>
      {auction.count >= auction.target ? (
        <p className="auction-reached">✓ Megvan a vállalás! Mehet tovább, vagy befejezhetitek.</p>
      ) : null}
      <form className="guess-form auction-note" onSubmit={submit}>
        <label htmlFor="auction-note-input">Elhangzott válasz (nem kötelező)</label>
        <div className="guess-row">
          <input
            id="auction-note-input"
            value={note}
            maxLength={40}
            autoComplete="off"
            disabled={paused}
            onChange={(event) => setNote(event.target.value)}
          />
          <button type="submit" disabled={paused}>
            +1 felírva
          </button>
        </div>
      </form>
      {notes.length > 0 ? (
        <ul className="auction-notes" aria-label="Felírt válaszok">
          {notes.map((text, index) => (
            <li key={`${index}-${text}`}>{text}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function AuctionRound({
  question,
  round,
  revealed,
  paused,
  dispatch,
  participants,
  revealExtras,
}: RoundViewProps<'auction'>) {
  const auction = round.auction;
  if (!auction) return null;
  const competitive = isCompetitiveAuction(auction);
  const winner = participants.find((p) => p.id === auction.winnerId);

  let stage = null;
  if (!revealed) {
    if (auction.stage === 'bidding' && competitive) {
      stage = (
        <Bidding
          auction={auction}
          participants={participants}
          paused={paused}
          dispatch={dispatch}
        />
      );
    } else if (auction.stage === 'bidding') {
      stage = (
        <div className="auction-turn">
          <p>Hány jó választ vállaltok közösen?</p>
          <TargetDial auction={auction} paused={paused} dispatch={dispatch} label="Vállalás" />
          <p className="auction-rule">Indítás után {question.seconds} másodpercetek lesz.</p>
        </div>
      );
    } else if (auction.stage === 'ready') {
      stage = (
        <div className="auction-turn">
          <p>
            <strong>{winner?.name ?? 'A csoport'}</strong> vállalta:
          </p>
          <p className="auction-target">{auction.target} jó válasz</p>
          <p className="auction-rule">
            {question.seconds} másodperc. A műsorvezető számolja a jó, nem ismétlődő válaszokat.
          </p>
        </div>
      );
    } else {
      stage = (
        <Counting auction={auction} timer={round.timer} paused={paused} dispatch={dispatch} />
      );
    }
  }

  const success = auction.outcome === 'success';
  const notes = auction.notes.filter(Boolean);

  return (
    <div className="game-board">
      <div className="auction-stage">
        <p className="auction-category">{question.categoryHu}</p>
        {revealed ? (
          <div className={`auction-result ${success ? 'is-success' : 'is-fail'}`}>
            <span aria-hidden="true">{success ? '✓' : '✗'}</span>
            <strong>
              {auction.count} / {auction.target}
            </strong>
            <small>jó válasz</small>
          </div>
        ) : (
          stage
        )}
      </div>

      {revealed ? (
        <RoundPanel
          revealed
          label="Az eredmény"
          title={success ? 'Sikerült!' : 'Most nem jött össze'}
        >
          <p className="group-answer">
            {winner ? `${winner.name} vállalása` : 'A közös vállalás'}:{' '}
            <strong>{auction.target}</strong> · Elhangzott: <strong>{auction.count}</strong>
          </p>
          {notes.length > 0 ? (
            <p className="accepted-answers">
              Felírt válaszok: <strong>{notes.join(' · ')}</strong>
            </p>
          ) : null}
          {question.examplesHu?.length ? (
            <p className="reveal-explanation">
              Még néhány jó válasz: {question.examplesHu.join(', ')}
            </p>
          ) : null}
          {revealExtras}
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Ki tud többet?" title="Ki vállal többet?">
          <p>
            {competitive
              ? 'Licitáljatok sorban: mindig többet kell vállalni, vagy passzolni. Aki a legtöbbet vállalja, az válaszol.'
              : 'Vállaljatok egy számot, aztán mondjátok a válaszokat, amíg tart az idő!'}
          </p>
        </RoundPanel>
      )}
    </div>
  );
}
