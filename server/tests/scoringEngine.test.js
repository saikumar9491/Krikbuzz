import { describe, it, expect } from 'vitest';
import {
  applyDelivery,
  calcRunRate,
  createInitialMatchData,
  formatOvers
} from '../src/engine/scoringEngine.js';
import { getBucketForRuns, scorePredictionBucket } from '../src/engine/bucketUtils.js';

describe('scoringEngine (deterministic cricket logic)', () => {
  it('formats overs using legal balls only', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(1)).toBe('0.1');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(14)).toBe('2.2');
    expect(formatOvers(120)).toBe('20.0');
  });

  it('calculates run rate correctly', () => {
    expect(calcRunRate(0, 0)).toBe(0);
    expect(calcRunRate(10, 6)).toBe(10);
    expect(calcRunRate(9, 4)).toBe(13.5);
    expect(calcRunRate(150, 90)).toBe(10);
  });

  it('does not increment legal balls on wides or no-balls', () => {
    let state = createInitialMatchData({ matchId: 'demo', oversPerInnings: 2 });

    // Wide
    let res = applyDelivery(state, { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 });
    expect(res.ballData.isLegal).toBe(false);
    expect(res.ballData.seq).toBe(1);
    expect(res.nextMatchState.scorecard.runs).toBe(1);
    expect(res.nextMatchState.scorecard.legalBalls).toBe(0);
    expect(res.nextMatchState.scorecard.overs).toBe('0.0');
    expect(res.nextMatchState.scorecard.extras.wide).toBe(1);
    state = res.nextMatchState;

    // No-ball with boundary off bat
    res = applyDelivery(state, { runsOffBat: 4, extrasType: 'noBall', extrasRuns: 1 });
    expect(res.ballData.isLegal).toBe(false);
    expect(res.ballData.seq).toBe(2);
    expect(res.nextMatchState.scorecard.runs).toBe(6);
    expect(res.nextMatchState.scorecard.legalBalls).toBe(0);
    expect(res.nextMatchState.scorecard.overs).toBe('0.0');
    expect(res.nextMatchState.scorecard.extras.noBall).toBe(1);
    state = res.nextMatchState;

    // First legal ball
    res = applyDelivery(state, { runsOffBat: 2, extrasType: 'none' });
    expect(res.ballData.isLegal).toBe(true);
    expect(res.ballData.seq).toBe(3);
    expect(res.nextMatchState.scorecard.runs).toBe(8);
    expect(res.nextMatchState.scorecard.legalBalls).toBe(1);
    expect(res.nextMatchState.scorecard.overs).toBe('0.1');
    expect(res.nextMatchState.scorecard.runRate).toBe(48);
  });

  it('rotates strike on odd runs and swaps strike + rotates bowler after 6 legal balls', () => {
    let state = createInitialMatchData({ matchId: 'demo', oversPerInnings: 2 });
    const opener1 = state.scorecard.striker;
    const opener2 = state.scorecard.nonStriker;
    const bowler1 = state.scorecard.currentBowler;

    // Ball 1: single swaps strike
    let res = applyDelivery(state, { runsOffBat: 1, extrasType: 'none' });
    expect(res.nextMatchState.scorecard.striker).toBe(opener2);
    state = res.nextMatchState;

    // Balls 2-6: dots complete over 1 -> strike swaps back to opener2? Wait: opener2 was striker, swaps to opener1
    for (let i = 0; i < 5; i += 1) {
      res = applyDelivery(state, { runsOffBat: 0, extrasType: 'none' });
      state = res.nextMatchState;
    }

    expect(state.currentOver).toBe(2);
    expect(state.startedOver).toBe(1);
    expect(state.legalBallsInOver).toBe(0);
    expect(state.scorecard.overs).toBe('1.0');
    expect(state.scorecard.striker).toBe(opener1);
    expect(state.scorecard.currentBowler).not.toBe(bowler1);
  });

  it('does not credit runOut wickets to the bowler', () => {
    const state = createInitialMatchData({ matchId: 'demo', oversPerInnings: 2 });
    const res = applyDelivery(state, {
      runsOffBat: 0,
      extrasType: 'none',
      isWicket: true,
      wicketType: 'runOut'
    });

    expect(res.nextMatchState.scorecard.wickets).toBe(1);
    const bowler = res.nextMatchState.inningsData[0].bowlers[0];
    expect(bowler.wickets).toBe(0);
  });

  it('transitions innings and rolls over match cycles while strictly preserving lastSeq', () => {
    let state = createInitialMatchData({ matchId: 'demo', oversPerInnings: 1 });
    let prevSeq = 0;

    // Complete Innings 1 (6 legal balls of 2 runs -> 12/0)
    for (let i = 0; i < 6; i += 1) {
      const res = applyDelivery(state, { runsOffBat: 2, extrasType: 'none' });
      expect(res.ballData.seq).toBe(prevSeq + 1);
      prevSeq = res.ballData.seq;
      state = res.nextMatchState;
    }

    expect(state.cycleNumber).toBe(1);
    expect(state.innings).toBe(2);
    expect(state.target).toBe(13);
    expect(state.startedOver).toBe(0);
    expect(state.lastSeq).toBe(6);

    // Chase target in Innings 2: 3 balls of 6 runs (18 >= 13)
    for (let i = 0; i < 3; i += 1) {
      const res = applyDelivery(state, { runsOffBat: 6, extrasType: 'none' });
      expect(res.ballData.seq).toBe(prevSeq + 1);
      prevSeq = res.ballData.seq;
      state = res.nextMatchState;
    }

    expect(state.cycleNumber).toBe(2);
    expect(state.innings).toBe(1);
    expect(state.target).toBeNull();
    expect(state.lastSeq).toBe(9);
    expect(state.lastResult).toMatch(/won by 10 wickets/i);
  });

  it('ends a full T20 innings after exactly 120 legal deliveries even with extras', () => {
    let state = createInitialMatchData({ matchId: 'demo', oversPerInnings: 20 });

    // Bowl 2 wides (must NOT count toward 120 legal balls)
    state = applyDelivery(state, { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 }).nextMatchState;
    state = applyDelivery(state, { runsOffBat: 0, extrasType: 'noBall', extrasRuns: 1 }).nextMatchState;
    expect(state.innings).toBe(1);
    expect(state.scorecard.legalBalls).toBe(0);

    // Bowl 120 legal singles
    for (let i = 0; i < 120; i += 1) {
      state = applyDelivery(state, { runsOffBat: 1, extrasType: 'none' }).nextMatchState;
    }

    expect(state.innings).toBe(2);
    expect(state.target).toBe(123); // 120 runs + 2 extras = 122 -> target 123
    expect(state.lastSeq).toBe(122);
    expect(state.inningsData[0].overs).toBe('20.0');
    expect(state.inningsData[0].completed).toBe(true);
  });

  it('ends an innings after 10 wickets', () => {
    let state = createInitialMatchData({ matchId: 'demo', oversPerInnings: 20 });

    for (let i = 0; i < 10; i += 1) {
      state = applyDelivery(state, {
        runsOffBat: 0,
        extrasType: 'none',
        isWicket: true,
        wicketType: 'bowled'
      }).nextMatchState;
    }

    expect(state.innings).toBe(2);
    expect(state.target).toBe(1); // 0 runs -> target 1
    expect(state.inningsData[0].wickets).toBe(10);
    expect(state.inningsData[0].completed).toBe(true);
    expect(state.lastSeq).toBe(10);
  });

  it('tracks batter runs and balls faced accurately across wides and legal balls', () => {
    let state = createInitialMatchData({ matchId: 'demo', oversPerInnings: 20 });
    const striker = state.scorecard.striker;

    // Wide should NOT count as ball faced
    state = applyDelivery(state, { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 }).nextMatchState;
    // Boundary off bat counts as 4 runs & 1 ball faced
    state = applyDelivery(state, { runsOffBat: 4, extrasType: 'none' }).nextMatchState;
    // Six off bat counts as 6 runs & 1 ball faced
    state = applyDelivery(state, { runsOffBat: 6, extrasType: 'none' }).nextMatchState;

    const batter = state.inningsData[0].batters.find((b) => b.name === striker);
    expect(batter.runs).toBe(10);
    expect(batter.balls).toBe(2);
    expect(batter.fours).toBe(1);
    expect(batter.sixes).toBe(1);
    expect(batter.strikeRate).toBe(500);
  });
});

describe('bucketUtils (prediction scoring)', () => {
  it('maps runs to the right bucket', () => {
    expect(getBucketForRuns(0)).toBe('0-5');
    expect(getBucketForRuns(5)).toBe('0-5');
    expect(getBucketForRuns(6)).toBe('6-10');
    expect(getBucketForRuns(10)).toBe('6-10');
    expect(getBucketForRuns(11)).toBe('11+');
    expect(getBucketForRuns(24)).toBe('11+');
  });

  it('awards 10 for exact, 3 for adjacent, and 0 for non-adjacent buckets', () => {
    expect(scorePredictionBucket('0-5', '0-5')).toBe(10);
    expect(scorePredictionBucket('6-10', '6-10')).toBe(10);
    expect(scorePredictionBucket('11+', '11+')).toBe(10);

    expect(scorePredictionBucket('0-5', '6-10')).toBe(3);
    expect(scorePredictionBucket('6-10', '0-5')).toBe(3);
    expect(scorePredictionBucket('6-10', '11+')).toBe(3);
    expect(scorePredictionBucket('11+', '6-10')).toBe(3);

    expect(scorePredictionBucket('0-5', '11+')).toBe(0);
    expect(scorePredictionBucket('11+', '0-5')).toBe(0);
  });
});
