/**
 * Ki tud többet? bidding and counting, as pure functions over plain data. Competitive play needs at
 * least two bidders; otherwise (cooperative or one participant) the group simply sets a target.
 */
export type AuctionStage = 'bidding' | 'ready' | 'counting' | 'done';

export type AuctionBid = Readonly<{ participantId: string; amount: number }>;

export type AuctionState = Readonly<{
  stage: AuctionStage;
  /** Bidding order; empty when the group sets its own target. */
  order: readonly string[];
  /** Index into `order` of the bidder whose turn it is. */
  turn: number;
  bids: readonly AuctionBid[];
  passed: readonly string[];
  /** The amount on the host's dial while bidding; the confirmed target afterwards. */
  target: number;
  winnerId: string | null;
  /** Accepted answers, as counted by the host. */
  count: number;
  /** One optional note per counted answer (empty string when none was typed). */
  notes: readonly string[];
  outcome: 'success' | 'fail' | null;
  minBid: number;
  maxBid: number;
}>;

export type AuctionLimits = Readonly<{ minBid: number; maxBid: number }>;

/** Upper bound for the bid dial when a question sets no `maxBid`. */
export const AUCTION_FALLBACK_MAX_BID = 50;
const NOTE_MAX_LENGTH = 40;

export function getAuctionLimits(
  question: Readonly<{ minBid: number; maxBid?: number }>,
): AuctionLimits {
  return {
    minBid: question.minBid,
    maxBid: Math.max(question.minBid, question.maxBid ?? AUCTION_FALLBACK_MAX_BID),
  };
}

/** `firstBidder` rotates who opens the bidding from round to round. */
export function createAuction(
  participantIds: readonly string[],
  firstBidder: number,
  limits: AuctionLimits,
): AuctionState {
  const count = participantIds.length;
  const start = count > 0 ? firstBidder % count : 0;
  const order =
    count >= 2 ? [...participantIds.slice(start), ...participantIds.slice(0, start)] : [];
  return {
    stage: 'bidding',
    order,
    turn: 0,
    bids: [],
    passed: [],
    target: limits.minBid,
    winnerId: null,
    count: 0,
    notes: [],
    outcome: null,
    minBid: limits.minBid,
    maxBid: limits.maxBid,
  };
}

export function isCompetitiveAuction(auction: AuctionState): boolean {
  return auction.order.length >= 2;
}

export function getHighBid(auction: AuctionState): AuctionBid | null {
  return auction.bids.at(-1) ?? null;
}

export function getActiveBidder(auction: AuctionState): string | null {
  if (auction.stage !== 'bidding' || !isCompetitiveAuction(auction)) return null;
  return auction.order[auction.turn] ?? null;
}

/** Bids must strictly increase; the first bid starts at the question's minimum. */
export function getMinimumBid(auction: AuctionState): number {
  const high = getHighBid(auction);
  return high ? high.amount + 1 : auction.minBid;
}

/** The last bidder standing cannot pass while nobody has bid: someone has to take the challenge. */
export function canPass(auction: AuctionState): boolean {
  if (getActiveBidder(auction) === null) return false;
  if (getHighBid(auction)) return true;
  return auction.order.filter((id) => !auction.passed.includes(id)).length > 1;
}

export function canBid(auction: AuctionState): boolean {
  return (
    getActiveBidder(auction) !== null &&
    auction.target >= getMinimumBid(auction) &&
    auction.target <= auction.maxBid
  );
}

/** Next bidder after `from`, skipping passed bidders and the current high bidder. */
function nextTurn(
  auction: AuctionState,
  passed: readonly string[],
  from: number,
  highBidderId: string | null,
): number | null {
  const count = auction.order.length;
  for (let step = 1; step <= count; step += 1) {
    const index = (from + step) % count;
    const id = auction.order[index];
    if (!passed.includes(id) && id !== highBidderId) return index;
  }
  return null;
}

function decide(auction: AuctionState, bid: AuctionBid): AuctionState {
  return { ...auction, stage: 'ready', winnerId: bid.participantId, target: bid.amount };
}

export function adjustTarget(auction: AuctionState, delta: number): AuctionState {
  if (auction.stage !== 'bidding') return auction;
  const minimum = getMinimumBid(auction);
  const target = Math.min(auction.maxBid, Math.max(minimum, auction.target + delta));
  return target === auction.target ? auction : { ...auction, target };
}

export function placeBid(auction: AuctionState): AuctionState {
  const bidder = getActiveBidder(auction);
  if (!bidder || !canBid(auction)) return auction;
  const bid = { participantId: bidder, amount: auction.target };
  const bidded = { ...auction, bids: [...auction.bids, bid] };
  if (bid.amount >= auction.maxBid) return decide(bidded, bid);
  const turn = nextTurn(bidded, bidded.passed, auction.turn, bidder);
  if (turn === null) return decide(bidded, bid);
  return { ...bidded, turn, target: Math.min(auction.maxBid, bid.amount + 1) };
}

export function passBid(auction: AuctionState): AuctionState {
  const bidder = getActiveBidder(auction);
  if (!bidder || !canPass(auction)) return auction;
  const passed = [...auction.passed, bidder];
  const high = getHighBid(auction);
  const turn = nextTurn(auction, passed, auction.turn, high?.participantId ?? null);
  if (turn === null) return high ? decide({ ...auction, passed }, high) : auction;
  return {
    ...auction,
    passed,
    turn,
    target: Math.max(auction.target, getMinimumBid(auction)),
  };
}

/** The timer may start once a winner is confirmed, or straight away when the group sets a target. */
export function canStartCounting(auction: AuctionState): boolean {
  return (
    auction.stage === 'ready' || (auction.stage === 'bidding' && !isCompetitiveAuction(auction))
  );
}

export function startCounting(auction: AuctionState): AuctionState {
  return canStartCounting(auction) ? { ...auction, stage: 'counting' } : auction;
}

export function countAnswer(auction: AuctionState, note = ''): AuctionState {
  if (auction.stage !== 'counting') return auction;
  return {
    ...auction,
    count: auction.count + 1,
    notes: [...auction.notes, note.trim().slice(0, NOTE_MAX_LENGTH)],
  };
}

export function uncountAnswer(auction: AuctionState): AuctionState {
  if (auction.stage !== 'counting' || auction.count === 0) return auction;
  return { ...auction, count: auction.count - 1, notes: auction.notes.slice(0, -1) };
}

/** Early finish or timeout; success only when the counted answers reach the target. */
export function finishAuction(auction: AuctionState): AuctionState {
  if (auction.stage !== 'counting') return auction;
  return {
    ...auction,
    stage: 'done',
    outcome: auction.count >= auction.target ? 'success' : 'fail',
  };
}
