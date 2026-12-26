import { describe, expect, it } from 'vitest';
import { verifyClaimsAgainstFacts } from '../src/ai/askService.js';
import { verifySummaryAgainstFacts } from '../src/ai/summaryService.js';

describe('AI grounding verifiers (whole-token numeric checks)', () => {
  const factMap = {
    'score.current': 'India 142/3 in 15.2 overs (CRR 9.26)',
    'batter.top': 'V. Kohli: 64 runs off 41 balls (6 fours, 2 sixes, SR 156.1)'
  };
  const stats = {
    meta: { innings: 1, cycleNumber: 1, lastSeq: 92 },
    currentScore: { runs: 142, wickets: 3, overs: '15.2', runRate: 9.26 },
    allBatters: [{ name: 'V. Kohli' }, { name: 'R. Sharma' }],
    allBowlers: [{ name: 'M. Starc' }]
  };

  it('accepts Ask summary when all numbers and players match verified facts', () => {
    expect(
      verifyClaimsAgainstFacts(
        'India are 142/3 in 15.2 overs, led by V. Kohli with 64 off 41 balls.',
        factMap,
        stats
      )
    ).toBe(true);
  });

  it('rejects Ask summary containing substring numeric hallucination (e.g. "42" from "142")', () => {
    expect(
      verifyClaimsAgainstFacts('India scored 42 runs in the powerplay.', factMap, stats)
    ).toBe(false);
  });

  it('rejects Ask summary mentioning an unknown player', () => {
    expect(
      verifyClaimsAgainstFacts('S. Tendulkar has scored 64 runs.', factMap, stats)
    ).toBe(false);
  });

  it('accepts grounded G2 innings summary with exact facts', () => {
    const facts = {
      innings: 1,
      runs: 185,
      wickets: 5,
      overs: '20.0',
      runRate: 9.25,
      topBatters: [{ name: 'V. Kohli', runs: 78, balls: 49, fours: 8, sixes: 3 }]
    };
    expect(
      verifySummaryAgainstFacts(
        'India finished at 185/5 in 20.0 overs.',
        [
          'V. Kohli struck 78 off 49 balls.',
          'The innings included 8 fours and 3 sixes.',
          'Run rate ended at 9.25 across the innings.'
        ],
        facts
      )
    ).toBe(true);
  });

  it('rejects G2 innings summary with invented substring number (e.g. "85" from "185")', () => {
    const facts = { innings: 1, runs: 185, wickets: 5, overs: '20.0' };
    expect(
      verifySummaryAgainstFacts(
        'India scored 185/5 in 20.0 overs.',
        [
          'Powerplay produced 85 runs.',
          'Middle overs stayed steady.',
          'Wickets fell at regular intervals.'
        ],
        facts
      )
    ).toBe(false);
  });
});
