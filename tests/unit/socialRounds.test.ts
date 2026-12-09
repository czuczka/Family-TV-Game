import type { Question, QuestionOf } from '../../src/content/schemas';
import { parseQuestionPack } from '../../src/content/packLoader';
import {
  canPass,
  createAuction,
  getActiveBidder,
  passBid,
  placeBid,
  adjustTarget,
} from '../../src/engine/auction';
import { alternateEras, createSchedule, pickFreePlayQuestion } from '../../src/engine/scheduler';
import {
  canScoreRound,
  createSession,
  getScore,
  sessionReducer,
  type SessionAction,
  type SessionSettings,
  type SessionState,
} from '../../src/engine/session';
import { matchSurveyGuess } from '../../src/games/survey/surveyMatcher';
import { findQuestion, makeSettings, questions, teamSettings } from './helpers';

const step = (state: SessionState, ...actions: SessionAction[]) =>
  actions.reduce(sessionReducer, state);

const threeTeams = makeSettings({
  mode: 'teams',
  scoringEnabled: true,
  participants: [
    { id: 'a', name: 'Alma', color: '#ffd447' },
    { id: 'b', name: 'Barack', color: '#65e0c2' },
    { id: 'c', name: 'Cseresznye', color: '#ff8fab' },
  ],
});

function single(question: Question, settings: SessionSettings = makeSettings(), seed = 3) {
  return createSession(
    { ...settings, gameIds: [question.gameId], roundCount: 1 },
    [question],
    seed,
    `t-${question.id}`,
  );
}

describe('Mit mondana a többség? matching', () => {
  const question = findQuestion('survey', 'survey-cipo');

  it('matches labels and aliases exactly after case, accent and space normalization', () => {
    expect(matchSurveyGuess(question, 'kavics')).toBe('kavics');
    expect(matchSurveyGuess(question, '  KŐ ')).toBe('kavics');
    expect(matchSurveyGuess(question, 'ragogumi')).toBe('ragogumi');
    expect(matchSurveyGuess(question, 'Rágó gumi')).toBe('ragogumi');
  });

  it('never fuzzily accepts an unknown or near-miss guess', () => {
    expect(matchSurveyGuess(question, 'kavicsx')).toBeNull();
    expect(matchSurveyGuess(question, 'zokni')).toBeNull();
    expect(matchSurveyGuess(question, '   ')).toBeNull();
  });

  it('rejects packs whose aliases point at two different answers', () => {
    const pack = {
      schemaVersion: 1,
      id: 'bad-survey',
      titleHu: 'Hibás',
      assets: [],
      questions: [
        {
          ...question,
          id: 'bad',
          answers: [
            { id: 'a', labelHu: 'Kő', aliasesHu: [], points: 10 },
            { id: 'b', labelHu: 'Kavics', aliasesHu: ['ko'], points: 5 },
            { id: 'c', labelHu: 'Homok', aliasesHu: [], points: 1 },
          ],
        },
      ],
    };
    expect(() => parseQuestionPack(pack)).toThrow(/nem egyértelmű/);
  });

  it('requires provenance and sources for real survey data', () => {
    const pack = {
      schemaVersion: 1,
      id: 'sourced',
      titleHu: 'Forrás nélkül',
      assets: [],
      questions: [{ ...question, id: 'sourced', dataKind: 'sourcedSurvey' }],
    };
    expect(() => parseQuestionPack(pack)).toThrow(/felmérés/);
  });
});

describe('Mit mondana a többség? round', () => {
  const question = findQuestion('survey', 'survey-cipo');
  const guess = (text: string): SessionAction => ({
    type: 'SURVEY_GUESS',
    guess: text,
    answerId: matchSurveyGuess(question, text),
  });

  it('reveals a matched answer once and reports duplicates without changes', () => {
    let state = step(single(question), { type: 'START_ROUND' }, guess('Kő'));
    expect(state.rounds[0].survey?.revealed).toEqual(['kavics']);
    expect(state.rounds[0].survey?.lastGuess?.outcome).toBe('matched');

    state = step(state, guess('kavicsok'));
    expect(state.rounds[0].survey?.revealed).toEqual(['kavics']);
    expect(state.rounds[0].survey?.lastGuess?.outcome).toBe('duplicate');
  });

  it('lets the host strike or dismiss an unmatched guess, and stops at the strike limit', () => {
    let state = step(single(question), { type: 'START_ROUND' }, guess('zokni'));
    expect(state.rounds[0].survey?.lastGuess?.outcome).toBe('unmatched');
    state = step(state, { type: 'SURVEY_DISMISS' });
    expect(state.rounds[0].survey?.lastGuess).toBeNull();
    // A strike needs an unmatched guess on screen.
    expect(step(state, { type: 'SURVEY_STRIKE' })).toBe(state);

    for (const text of ['zokni', 'kulcs', 'banán']) {
      state = step(state, guess(text), { type: 'SURVEY_STRIKE' });
    }
    expect(state.rounds[0].survey?.strikes).toBe(3);
    const blocked = step(state, guess('kavics'));
    expect(blocked.rounds[0].survey?.revealed).toEqual([]);
    expect(step(state, { type: 'REVEAL' }).phase).toBe('reveal');
  });

  it('ignores answer IDs that are not on this board', () => {
    const state = step(
      single(question),
      { type: 'START_ROUND' },
      {
        type: 'SURVEY_GUESS',
        guess: 'hamis',
        answerId: 'not-on-board',
      },
    );
    expect(state.rounds[0].survey?.lastGuess?.outcome).toBe('unmatched');
  });

  it('tracks the active team and awards the board subtotal as one ledger entry', () => {
    let state = step(
      single(question, teamSettings),
      { type: 'START_ROUND' },
      { type: 'SET_ACTIVE_PARTICIPANT', participantId: 'team-two' },
      guess('pók'),
      guess('víz'),
    );
    expect(state.rounds[0].survey?.activeParticipantId).toBe('team-two');
    state = step(
      state,
      { type: 'REVEAL' },
      { type: 'OPEN_SCORING' },
      { type: 'AWARD_POINTS', recipientId: 'team-two', points: 43 },
      { type: 'AWARD_POINTS', recipientId: 'team-two', points: 43 },
    );
    expect(state.awards).toHaveLength(1);
    expect(getScore(state, 'team-two')).toBe(43);
  });
});

describe('Ki tud többet? bidding', () => {
  const limits = { minBid: 1, maxBid: 10 };

  it('rotates the opening bidder and requires strictly increasing bids', () => {
    let auction = createAuction(['a', 'b', 'c'], 1, limits);
    expect(auction.order).toEqual(['b', 'c', 'a']);
    expect(getActiveBidder(auction)).toBe('b');

    auction = placeBid(adjustTarget(auction, 2)); // b bids 3
    expect(auction.bids).toEqual([{ participantId: 'b', amount: 3 }]);
    expect(getActiveBidder(auction)).toBe('c');
    expect(auction.target).toBe(4);

    // The dial cannot go below the next legal bid.
    const lowered = adjustTarget(auction, -3);
    expect(lowered.target).toBe(4);
  });

  it('keeps passed bidders out and confirms the last bidder standing', () => {
    let auction = createAuction(['a', 'b', 'c'], 0, limits);
    auction = placeBid(auction); // a: 1
    auction = passBid(auction); // b passes
    expect(getActiveBidder(auction)).toBe('c');
    auction = placeBid(auction); // c: 2
    expect(getActiveBidder(auction)).toBe('a'); // b is skipped
    auction = passBid(auction); // a passes → c wins
    expect(auction.stage).toBe('ready');
    expect(auction.winnerId).toBe('c');
    expect(auction.target).toBe(2);
  });

  it('ends bidding immediately at the maximum bid', () => {
    let auction = createAuction(['a', 'b'], 0, limits);
    auction = placeBid(adjustTarget(auction, 50));
    expect(auction.target).toBe(10);
    expect(auction.stage).toBe('ready');
    expect(auction.winnerId).toBe('a');
  });

  it('never lets the last bidder pass while nobody has bid', () => {
    let auction = createAuction(['a', 'b'], 0, limits);
    auction = passBid(auction);
    expect(getActiveBidder(auction)).toBe('b');
    expect(canPass(auction)).toBe(false);
    expect(passBid(auction)).toBe(auction);
  });

  it('has no bidding order with fewer than two participants', () => {
    expect(createAuction(['solo'], 0, limits).order).toEqual([]);
    expect(createAuction([], 0, limits).order).toEqual([]);
  });
});

describe('Ki tud többet? round', () => {
  const question = findQuestion('auction', 'auction-gyumolcsok');

  it('lets a cooperative group set a target, count answers and succeed', () => {
    let state = step(
      single(question),
      { type: 'START_ROUND', now: 0 },
      { type: 'AUCTION_ADJUST', delta: 2 },
    );
    expect(state.rounds[0].auction?.target).toBe(3);
    expect(step(state, { type: 'REVEAL' }).phase).toBe('challenge');

    state = step(state, { type: 'AUCTION_START', now: 1000 });
    expect(state.rounds[0].timer?.runningSince).toBe(1000);
    state = step(
      state,
      { type: 'AUCTION_COUNT', note: 'alma' },
      { type: 'AUCTION_COUNT' },
      { type: 'AUCTION_COUNT', note: 'szilva' },
      { type: 'AUCTION_UNCOUNT' },
      { type: 'AUCTION_COUNT', note: 'körte' },
    );
    expect(state.rounds[0].auction?.count).toBe(3);
    expect(state.rounds[0].auction?.notes).toEqual(['alma', '', 'körte']);

    state = step(state, { type: 'AUCTION_FINISH', now: 5000 });
    expect(state.phase).toBe('reveal');
    expect(state.rounds[0].auction?.outcome).toBe('success');
    expect(state.rounds[0].timer?.runningSince).toBeNull();
    expect(canScoreRound(state)).toBe(false);
  });

  it('reports a failed target at timeout and awards nothing automatically', () => {
    let state = step(
      single(question, threeTeams),
      { type: 'START_ROUND' },
      { type: 'AUCTION_ADJUST', delta: 4 },
      { type: 'AUCTION_BID' },
      { type: 'AUCTION_PASS' },
      { type: 'AUCTION_PASS' },
    );
    expect(state.rounds[0].auction?.stage).toBe('ready');
    state = step(
      state,
      { type: 'AUCTION_START', now: 0 },
      { type: 'AUCTION_COUNT' },
      { type: 'AUCTION_FINISH', now: question.seconds * 1000 },
    );
    expect(state.rounds[0].auction?.outcome).toBe('fail');
    expect(state.awards).toEqual([]);
  });

  it('freezes the answer clock on pause and restarts it on resume', () => {
    let state = step(
      single(question),
      { type: 'START_ROUND' },
      { type: 'AUCTION_START', now: 0 },
      { type: 'PAUSE', now: 4000 },
    );
    expect(state.rounds[0].timer).toMatchObject({ elapsedMs: 4000, runningSince: null });
    expect(step(state, { type: 'AUCTION_COUNT' }).rounds[0].auction?.count).toBe(0);
    state = step(state, { type: 'RESUME', now: 9000 });
    expect(state.rounds[0].timer?.runningSince).toBe(9000);
  });
});

describe('Kire illik leginkább?', () => {
  const question = findQuestion('family_vote', 'vote-kaloz');

  it('records a tie or a name but never opens scoring, even with scores on', () => {
    let state = step(
      single(question, teamSettings),
      { type: 'START_ROUND' },
      { type: 'VOTE_COUNTDOWN', now: 100 },
      { type: 'REVEAL' },
    );
    expect(state.rounds[0].vote?.countdownAt).toBe(100);
    state = step(state, { type: 'VOTE_RECORD', result: { kind: 'tie' } });
    expect(state.rounds[0].vote?.result).toEqual({ kind: 'tie' });
    state = step(state, { type: 'VOTE_RECORD', result: { kind: 'named', name: '  Mama  ' } });
    expect(state.rounds[0].vote?.result).toEqual({ kind: 'named', name: 'Mama' });

    expect(canScoreRound(state)).toBe(false);
    expect(step(state, { type: 'OPEN_SCORING' }).phase).toBe('reveal');
    const awarded = step(state, { type: 'AWARD_POINTS', recipientId: 'team-one', points: 100 });
    expect(awarded.awards).toEqual([]);
    expect(step(state, { type: 'NEXT_ROUND' }).phase).toBe('summary');
  });

  it('can be skipped without recording anything', () => {
    const state = step(single(question), { type: 'START_ROUND' }, { type: 'SKIP_ROUND' });
    expect(state.rounds[0]).toMatchObject({ skipped: true, completed: true });
    expect(state.rounds[0].vote?.result).toBeNull();
  });
});

describe('Generációk csatája era order', () => {
  const generations = questions.filter(
    (question): question is QuestionOf<'generations'> => question.gameId === 'generations',
  );

  it('alternates retro and modern and slots a shared clue after each pair', () => {
    const eras = alternateEras(generations).map((question) => question.era);
    expect(eras).toHaveLength(generations.length);
    for (let index = 1; index < eras.length; index += 1) {
      if (eras[index] !== 'shared' && eras[index - 1] !== 'shared') {
        expect(eras[index], eras.join(',')).not.toBe(eras[index - 1]);
      }
    }
    expect(eras.indexOf('shared')).toBe(2);
  });

  it('keeps alternation in a generations-only schedule', () => {
    const schedule = createSchedule(questions, {
      gameIds: ['generations'],
      difficulty: 'family',
      roundCount: 4,
      seed: 9,
    });
    const eras = schedule.map((id) => generations.find((question) => question.id === id)!.era);
    expect(eras[0]).not.toBe(eras[1]);
    expect(eras.slice(0, 2).sort()).toEqual(['modern', 'retro']);
  });

  it('prefers the opposite era in free play after a retro round', () => {
    const retro = generations.find((question) => question.era === 'retro')!;
    const request = { gameIds: ['generations'], difficulty: 'family', seed: 2 } as const;
    for (let seed = 0; seed < 5; seed += 1) {
      const next = pickFreePlayQuestion(questions, { ...request, seed }, 'generations', [retro.id]);
      expect(next?.gameId === 'generations' && next.era).toBe('modern');
    }
  });
});

describe('Scoring ledger', () => {
  const scored = (settings: SessionSettings) =>
    createSession(
      { ...settings, gameIds: ['truth'], roundCount: 2 },
      questions.filter((question) => question.gameId === 'truth'),
      5,
      'ledger',
    );
  const toScoring: SessionAction[] = [
    { type: 'START_ROUND' },
    { type: 'REVEAL' },
    { type: 'OPEN_SCORING' },
  ];

  it('accepts partial points, rejects invalid amounts and guards duplicates', () => {
    let state = step(scored(threeTeams), ...toScoring);
    state = step(
      state,
      { type: 'AWARD_POINTS', recipientId: 'a', points: 25 },
      { type: 'AWARD_POINTS', recipientId: 'a', points: 100 },
      { type: 'AWARD_POINTS', recipientId: 'b', points: 0 },
      { type: 'AWARD_POINTS', recipientId: 'b', points: 2.5 },
      { type: 'AWARD_POINTS', recipientId: 'b', points: 5000 },
      { type: 'AWARD_POINTS', recipientId: 'ghost', points: 50 },
      { type: 'AWARD_POINTS', recipientId: 'c', points: 50 },
    );
    expect(state.awards.map((award) => [award.recipientId, award.points])).toEqual([
      ['a', 25],
      ['c', 50],
    ]);
  });

  it('undoes only the current round and keeps earlier history across transitions', () => {
    let state = step(
      scored(threeTeams),
      ...toScoring,
      { type: 'AWARD_POINTS', recipientId: 'a', points: 100 },
      { type: 'NEXT_ROUND' },
      ...toScoring,
    );
    expect(state.currentRoundIndex).toBe(1);
    // Nothing awarded yet this round: the previous round's award is out of reach.
    expect(step(state, { type: 'UNDO_LAST_AWARD' }).awards).toHaveLength(1);

    state = step(
      state,
      { type: 'AWARD_POINTS', recipientId: 'b', points: 50 },
      { type: 'AWARD_POINTS', recipientId: 'a', points: 50 },
      { type: 'UNDO_LAST_AWARD' },
    );
    expect(getScore(state, 'a')).toBe(100);
    expect(getScore(state, 'b')).toBe(50);
    state = step(state, { type: 'NEXT_ROUND' });
    expect(state.phase).toBe('summary');
    expect(step(state, { type: 'UNDO_LAST_AWARD' })).toBe(state);
  });

  it('cannot score when scoring is disabled globally', () => {
    const state = step(scored({ ...threeTeams, scoringEnabled: false }), ...toScoring);
    expect(state.phase).toBe('reveal');
    expect(canScoreRound(state)).toBe(false);
  });

  it('supports individual players as recipients', () => {
    const individual = makeSettings({
      mode: 'individual',
      scoringEnabled: true,
      participants: [
        { id: 'player-1', name: 'Anna', color: '#ffd447' },
        { id: 'player-2', name: 'Béla', color: '#65e0c2' },
      ],
    });
    const state = step(scored(individual), ...toScoring, {
      type: 'AWARD_POINTS',
      recipientId: 'player-2',
      points: 50,
    });
    expect(getScore(state, 'player-2')).toBe(50);
  });
});
