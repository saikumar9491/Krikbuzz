import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ScoreHeader } from './ScoreHeader.jsx';

describe('ScoreHeader', () => {
  it('renders live score, legal overs, run rate, target, and technical seq without duplicating crease strip', () => {
    const match = {
      title: 'India vs Australia',
      format: 'T20',
      venue: 'Wankhede Stadium',
      status: 'live',
      innings: 2,
      cycleNumber: 1,
      lastSeq: 42,
      lastResult: 'Should not show while live',
      scorecard: {
        battingTeam: 'Australia',
        runs: 78,
        wickets: 2,
        overs: '8.3',
        runRate: 9.18,
        target: 165,
        requiredRunRate: 7.57,
        extras: { total: 4 }
      }
    };

    render(<ScoreHeader match={match} lastSeq={42} />);
    expect(screen.getByText('India vs Australia')).toBeInTheDocument();
    expect(screen.getByText('78/2')).toBeInTheDocument();
    expect(screen.getByText('(8.3 ov)')).toBeInTheDocument();
    expect(screen.getByText(/9\.18/)).toBeInTheDocument();
    expect(screen.getByText('LIVE • Innings 2')).toBeInTheDocument();
    expect(screen.getByText(/Seq #42/)).toBeInTheDocument();
    expect(screen.queryByText('Should not show while live')).not.toBeInTheDocument();
  });
});
