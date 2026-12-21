import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ScoreHeader } from './ScoreHeader.jsx';

describe('ScoreHeader', () => {
  it('renders live score, legal overs, run rate, and active batters', () => {
    const match = {
      title: 'India vs Australia',
      format: 'T20',
      venue: 'Wankhede Stadium',
      innings: 2,
      cycleNumber: 1,
      lastSeq: 42,
      scorecard: {
        battingTeam: 'Australia',
        runs: 78,
        wickets: 2,
        overs: '8.3',
        runRate: 9.18,
        target: 165,
        requiredRunRate: 7.57,
        striker: 'G. Maxwell',
        nonStriker: 'S. Smith',
        currentBowler: 'J. Bumrah',
        extras: { total: 4 },
        thisOver: ['1', '4', 'W']
      }
    };

    render(<ScoreHeader match={match} lastSeq={42} />);
    expect(screen.getByText('India vs Australia')).toBeInTheDocument();
    expect(screen.getByText('78/2')).toBeInTheDocument();
    expect(screen.getByText('(8.3 ov)')).toBeInTheDocument();
    expect(screen.getByText(/9\.18/)).toBeInTheDocument();
    expect(screen.getByText(/G\. Maxwell/)).toBeInTheDocument();
    expect(screen.getByText(/J\. Bumrah/)).toBeInTheDocument();
    expect(screen.getByText(/Seq #42/)).toBeInTheDocument();
  });
});
