import { getBucketForRuns } from './bucketUtils.js';
import { buildFallbackCommentary } from './fallbackCommentary.js';
import { DEFAULT_TEAMS } from './teams.js';

export const WICKET_TYPES = Object.freeze(['bowled', 'caught', 'lbw', 'runOut', 'stumped']);

export function formatOvers(legalBalls) {
  const safe = Math.max(0, Math.floor(legalBalls));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

export function calcRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

export function calcRequiredRunRate(target, runs, legalBallsRemaining) {
  if (!target) return null;
  const needed = Math.max(0, target - runs);
  if (needed === 0) return 0;
  if (legalBallsRemaining <= 0) return null;
  return Number(((needed * 6) / legalBallsRemaining).toFixed(2));
}

function ensureBatter(inningsState, name, team) {
  let b = inningsState.batters.find((x) => x.name === name);
  if (!b) {
    b = {
      name,
      team,
      innings: inningsState.innings,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: 0,
      isOut: false,
      dismissal: null,
      battingOrder: inningsState.batters.length + 1
    };
    inningsState.batters.push(b);
  }
  return b;
}

function ensureBowler(inningsState, name, team) {
  let bw = inningsState.bowlers.find((x) => x.name === name);
  if (!bw) {
    bw = {
      name,
      team,
      innings: inningsState.innings,
      legalBalls: 0,
      overs: '0.0',
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      economy: 0
    };
    inningsState.bowlers.push(bw);
  }
  return bw;
}

export function createInitialInnings(inningsNumber, battingTeam, bowlingTeam) {
  const opener1 = battingTeam.players[0];
  const opener2 = battingTeam.players[1];
  const openingBowler = bowlingTeam.bowlers[0];

  const state = {
    innings: inningsNumber,
    battingTeam: battingTeam.name,
    bowlingTeam: bowlingTeam.name,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    extras: {
      total: 0,
      wide: 0,
      noBall: 0,
      bye: 0,
      legBye: 0
    },
    striker: opener1,
    nonStriker: opener2,
    currentBowler: openingBowler,
    nextBatterIndex: 2,
    bowlerRotationIndex: 0,
    batters: [],
    bowlers: [],
    fallOfWickets: [],
    completed: false
  };

  ensureBatter(state, opener1, battingTeam.name);
  ensureBatter(state, opener2, battingTeam.name);
  ensureBowler(state, openingBowler, bowlingTeam.name);
  return state;
}

export function buildScorecardSnapshot(inningsState, target, oversPerInnings, lastBallOutcome, thisOver) {
  const maxLegalBalls = oversPerInnings * 6;
  const remaining = Math.max(0, maxLegalBalls - inningsState.legalBalls);

  const sortedBatters = [...inningsState.batters].sort(
    (a, b) => b.runs - a.runs || a.balls - b.balls
  );
  const topBatter = sortedBatters[0]
    ? {
        name: sortedBatters[0].name,
        runs: sortedBatters[0].runs,
        balls: sortedBatters[0].balls,
        fours: sortedBatters[0].fours,
        sixes: sortedBatters[0].sixes,
        strikeRate: sortedBatters[0].strikeRate
      }
    : null;

  const sortedBowlers = [...inningsState.bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.economy - b.economy
  );
  const topBowler = sortedBowlers[0]
    ? {
        name: sortedBowlers[0].name,
        wickets: sortedBowlers[0].wickets,
        runsConceded: sortedBowlers[0].runsConceded,
        overs: sortedBowlers[0].overs,
        economy: sortedBowlers[0].economy
      }
    : null;

  return {
    runs: inningsState.runs,
    wickets: inningsState.wickets,
    legalBalls: inningsState.legalBalls,
    overs: inningsState.overs,
    runRate: inningsState.runRate,
    requiredRunRate: target ? calcRequiredRunRate(target, inningsState.runs, remaining) : null,
    target: target ?? null,
    battingTeam: inningsState.battingTeam,
    bowlingTeam: inningsState.bowlingTeam,
    striker: inningsState.striker,
    nonStriker: inningsState.nonStriker,
    currentBowler: inningsState.currentBowler,
    extras: { ...inningsState.extras },
    lastBallOutcome: lastBallOutcome ?? null,
    thisOver: [...thisOver],
    topBatter,
    topBowler
  };
}

export function createInitialMatchData({
  matchId = 'demo',
  title = 'India vs Australia',
  venue = 'Wankhede Stadium, Mumbai',
  oversPerInnings = 20,
  cycleNumber = 1,
  lastSeq = 0,
  intervalMs = 2500,
  teams = DEFAULT_TEAMS
} = {}) {
  const inn1 = createInitialInnings(1, teams[0], teams[1]);
  return {
    matchId,
    title,
    venue,
    format: 'T20',
    isSimulated: true,
    oversPerInnings,
    status: 'live',
    teams,
    cycleNumber,
    innings: 1,
    startedOver: 0,
    currentOver: 1,
    legalBallsInOver: 0,
    target: null,
    lastSeq,
    inningsData: [inn1],
    inningsSummaries: [],
    lastResult: null,
    scorecard: buildScorecardSnapshot(inn1, null, oversPerInnings, null, []),
    simulatorConfig: {
      running: true,
      intervalMs
    }
  };
}

export function generateRandomDelivery(rng = Math.random) {
  const roll = rng();
  if (roll < 0.30) return { runsOffBat: 0, extrasType: 'none', extrasRuns: 0, isWicket: false };
  if (roll < 0.62) return { runsOffBat: 1, extrasType: 'none', extrasRuns: 0, isWicket: false };
  if (roll < 0.72) return { runsOffBat: 2, extrasType: 'none', extrasRuns: 0, isWicket: false };
  if (roll < 0.74) return { runsOffBat: 3, extrasType: 'none', extrasRuns: 0, isWicket: false };
  if (roll < 0.85) return { runsOffBat: 4, extrasType: 'none', extrasRuns: 0, isWicket: false };
  if (roll < 0.90) return { runsOffBat: 6, extrasType: 'none', extrasRuns: 0, isWicket: false };
  if (roll < 0.945) {
    const wt = WICKET_TYPES[Math.floor(rng() * WICKET_TYPES.length)];
    return { runsOffBat: 0, extrasType: 'none', extrasRuns: 0, isWicket: true, wicketType: wt };
  }
  if (roll < 0.97) return { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1, isWicket: false };
  if (roll < 0.985) {
    const offBat = rng() < 0.5 ? 0 : rng() < 0.8 ? 1 : 4;
    return { runsOffBat: offBat, extrasType: 'noBall', extrasRuns: 1, isWicket: false };
  }
  if (roll < 0.993) return { runsOffBat: 0, extrasType: 'legBye', extrasRuns: 1, isWicket: false };
  return { runsOffBat: 0, extrasType: 'bye', extrasRuns: 1, isWicket: false };
}

function getOutcomeLabel(delivery) {
  if (delivery.isWicket) return 'W';
  if (delivery.extrasType === 'wide') {
    return delivery.extrasRuns > 1 ? `${delivery.extrasRuns}Wd` : 'Wd';
  }
  if (delivery.extrasType === 'noBall') {
    return delivery.runsOffBat > 0 ? `${delivery.runsOffBat}+Nb` : 'Nb';
  }
  if (delivery.extrasType === 'bye') return `${delivery.extrasRuns}B`;
  if (delivery.extrasType === 'legBye') return `${delivery.extrasRuns}Lb`;
  return String(delivery.runsOffBat);
}

/**
 * Pure deterministic transition function.
 * Clones match state, applies one delivery, and returns the exact Ball payload,
 * updated match state, over completion summary, and innings/match transitions.
 */
export function applyDelivery(matchDoc, rawDelivery = null, options = {}) {
  const delivery = rawDelivery || generateRandomDelivery(options.rng);
  const runsOffBat = Math.max(0, Number(delivery.runsOffBat ?? delivery.runs ?? 0));
  const extrasType = delivery.extrasType || (delivery.extras === 'none' ? 'none' : delivery.extras) || 'none';
  const extrasRuns =
    extrasType === 'none'
      ? 0
      : Math.max(1, Number(delivery.extrasRuns ?? (extrasType === 'wide' || extrasType === 'noBall' ? 1 : 1)));
  const isWicket = Boolean(delivery.isWicket);
  const wicketType = isWicket ? delivery.wicketType || 'caught' : null;
  const isLegal = extrasType !== 'wide' && extrasType !== 'noBall';
  const totalRuns = runsOffBat + extrasRuns;

  const state = JSON.parse(JSON.stringify(matchDoc));
  const teams = state.teams?.length === 2 ? state.teams : DEFAULT_TEAMS;
  const battingTeam = state.innings === 1 ? teams[0] : teams[1];
  const bowlingTeam = state.innings === 1 ? teams[1] : teams[0];

  let inningsState = state.inningsData.find((i) => i.innings === state.innings);
  if (!inningsState) {
    inningsState = createInitialInnings(state.innings, battingTeam, bowlingTeam);
    state.inningsData.push(inningsState);
  }

  const nextSeq = (state.lastSeq || 0) + 1;
  const currentCycle = state.cycleNumber || 1;
  const currentInnings = state.innings;
  const currentOver = state.currentOver;

  // Track the over as started as soon as its first delivery is bowled (locks predictions)
  if (state.startedOver < currentOver) {
    state.startedOver = currentOver;
  }

  const batterName = inningsState.striker;
  const nonStrikerName = inningsState.nonStriker;
  const bowlerName = inningsState.currentBowler;

  const batter = ensureBatter(inningsState, batterName, battingTeam.name);
  const bowler = ensureBowler(inningsState, bowlerName, bowlingTeam.name);

  // Team runs & extras
  inningsState.runs += totalRuns;
  if (extrasType !== 'none') {
    inningsState.extras.total += extrasRuns;
    inningsState.extras[extrasType] = (inningsState.extras[extrasType] || 0) + extrasRuns;
  }

  // Batter stats (wide does not count as ball faced)
  if (extrasType !== 'wide') {
    batter.balls += 1;
    batter.runs += runsOffBat;
    if (runsOffBat === 4) batter.fours += 1;
    if (runsOffBat === 6) batter.sixes += 1;
    batter.strikeRate =
      batter.balls > 0 ? Number(((batter.runs * 100) / batter.balls).toFixed(2)) : 0;
  }

  // Bowler stats (byes & legByes do not count against bowler)
  if (extrasType !== 'bye' && extrasType !== 'legBye') {
    bowler.runsConceded += totalRuns;
  }
  if (extrasType === 'wide') bowler.wides += 1;
  if (extrasType === 'noBall') bowler.noBalls += 1;
  if (isLegal) {
    inningsState.legalBalls += 1;
    bowler.legalBalls += 1;
    state.legalBallsInOver += 1;
  }

  inningsState.overs = formatOvers(inningsState.legalBalls);
  inningsState.runRate = calcRunRate(inningsState.runs, inningsState.legalBalls);
  bowler.overs = formatOvers(bowler.legalBalls);
  bowler.economy = calcRunRate(bowler.runsConceded, bowler.legalBalls);

  // Wicket accounting
  let dismissedPlayer = null;
  if (isWicket) {
    inningsState.wickets += 1;
    dismissedPlayer = batterName;
    batter.isOut = true;
    batter.dismissal = wicketType === 'runOut' ? 'run out' : `${wicketType} b ${bowlerName}`;
    if (wicketType !== 'runOut') {
      bowler.wickets += 1;
    }
    inningsState.fallOfWickets.push({
      wicketNumber: inningsState.wickets,
      batter: batterName,
      score: inningsState.runs,
      over: inningsState.overs,
      dismissal: batter.dismissal
    });
  }

  const outcome = getOutcomeLabel({ isWicket, extrasType, extrasRuns, runsOffBat });
  const priorThisOver = Array.isArray(state.scorecard?.thisOver) ? [...state.scorecard.thisOver] : [];
  const ballInOver = priorThisOver.length + 1;
  const updatedThisOver = [...priorThisOver, outcome];

  const snapshot = {
    runs: inningsState.runs,
    wickets: inningsState.wickets,
    legalBalls: inningsState.legalBalls,
    overs: inningsState.overs,
    runRate: inningsState.runRate,
    target: state.target ?? null,
    requiredRunRate: state.target
      ? calcRequiredRunRate(
          state.target,
          inningsState.runs,
          Math.max(0, state.oversPerInnings * 6 - inningsState.legalBalls)
        )
      : null
  };

  // Compute over summary totals from prior over stats if provided
  const overCompleted = state.legalBallsInOver === 6;

  // Check innings & match completion
  const allOut = inningsState.wickets >= 10;
  const oversComplete = inningsState.legalBalls >= state.oversPerInnings * 6;
  const targetChased = currentInnings === 2 && state.target !== null && inningsState.runs >= state.target;

  const inningsEnded = allOut || oversComplete || targetChased;
  const matchEnded = currentInnings === 2 && inningsEnded;

  let resultText = null;
  if (matchEnded) {
    const inn1Runs = state.inningsData.find((i) => i.innings === 1)?.runs ?? 0;
    const inn2Runs = inningsState.runs;
    if (inn2Runs > inn1Runs) {
      resultText = `${battingTeam.name} won by ${10 - inningsState.wickets} wicket${10 - inningsState.wickets === 1 ? '' : 's'}`;
    } else if (inn1Runs > inn2Runs) {
      const margin = inn1Runs - inn2Runs;
      resultText = `${bowlingTeam.name} won by ${margin} run${margin === 1 ? '' : 's'}`;
    } else {
      resultText = 'Match Tied';
    }
    state.lastResult = resultText;
  }

  const ballBase = {
    matchId: state.matchId,
    seq: nextSeq,
    cycleNumber: currentCycle,
    innings: currentInnings,
    over: currentOver,
    ballInOver,
    legalBallNumberInOver: state.legalBallsInOver,
    isLegal,
    runsOffBat,
    extras: { type: extrasType, runs: extrasRuns },
    totalRuns,
    isWicket,
    wicketType,
    dismissedPlayer,
    batter: batterName,
    nonStriker: nonStrikerName,
    bowler: bowlerName,
    battingTeam: battingTeam.name,
    bowlingTeam: bowlingTeam.name,
    outcome,
    inningsEnded,
    matchEnded,
    resultText,
    snapshot
  };

  ballBase.commentary = buildFallbackCommentary(ballBase);
  ballBase.aiCommentary = null;
  ballBase.commentarySource = 'fallback';

  // Bring in next batter if wicket and innings continues
  if (isWicket && !inningsEnded) {
    const nextBatter =
      battingTeam.players[inningsState.nextBatterIndex] || `Batter ${inningsState.nextBatterIndex + 1}`;
    inningsState.nextBatterIndex += 1;
    inningsState.striker = nextBatter;
    ensureBatter(inningsState, nextBatter, battingTeam.name);
  }

  // Rotate strike on odd runs off bat (or odd bye/legBye)
  const runningRuns = extrasType === 'bye' || extrasType === 'legBye' ? extrasRuns : runsOffBat;
  if (!inningsEnded && runningRuns % 2 === 1) {
    const tmp = inningsState.striker;
    inningsState.striker = inningsState.nonStriker;
    inningsState.nonStriker = tmp;
  }

  // Update scorecard snapshot right after this ball
  state.lastSeq = nextSeq;
  state.scorecard = buildScorecardSnapshot(
    inningsState,
    state.target,
    state.oversPerInnings,
    outcome,
    updatedThisOver
  );

  // Over transition
  let completedOverSummary = null;
  if (overCompleted || inningsEnded) {
    completedOverSummary = {
      matchId: state.matchId,
      cycleNumber: currentCycle,
      innings: currentInnings,
      over: currentOver,
      battingTeam: battingTeam.name,
      bowler: bowlerName,
      ballOutcomes: updatedThisOver,
      legalBalls: state.legalBallsInOver,
      // runs & wickets filled accurately by simulator from persisted balls in this over
      shouldSettle: overCompleted || inningsEnded
    };
  }

  let finishedInningsSnapshot = null;

  if (overCompleted && !inningsEnded) {
    // End of over: swap strike and rotate bowler
    const tmp = inningsState.striker;
    inningsState.striker = inningsState.nonStriker;
    inningsState.nonStriker = tmp;

    inningsState.bowlerRotationIndex = (inningsState.bowlerRotationIndex + 1) % bowlingTeam.bowlers.length;
    inningsState.currentBowler = bowlingTeam.bowlers[inningsState.bowlerRotationIndex];
    ensureBowler(inningsState, inningsState.currentBowler, bowlingTeam.name);

    state.currentOver += 1;
    state.legalBallsInOver = 0;
    state.scorecard.thisOver = [];
    state.scorecard.striker = inningsState.striker;
    state.scorecard.nonStriker = inningsState.nonStriker;
    state.scorecard.currentBowler = inningsState.currentBowler;
  }

  if (inningsEnded) {
    inningsState.completed = true;
    finishedInningsSnapshot = JSON.parse(JSON.stringify(inningsState));

    if (currentInnings === 1) {
      // Transition to Innings 2
      const target = inningsState.runs + 1;
      const inn2 = createInitialInnings(2, teams[1], teams[0]);
      state.innings = 2;
      state.target = target;
      state.currentOver = 1;
      state.startedOver = 0;
      state.legalBallsInOver = 0;
      state.inningsData = [inningsState, inn2];
      state.scorecard = buildScorecardSnapshot(inn2, target, state.oversPerInnings, outcome, []);
    } else {
      // Transition to a brand-new Match Cycle — strictly preserving lastSeq!
      const nextCycle = currentCycle + 1;
      const freshInn1 = createInitialInnings(1, teams[0], teams[1]);
      state.cycleNumber = nextCycle;
      state.innings = 1;
      state.target = null;
      state.inningsSummaries = [];
      state.currentOver = 1;
      state.startedOver = 0;
      state.legalBallsInOver = 0;
      state.inningsData = [freshInn1];
      state.scorecard = buildScorecardSnapshot(freshInn1, null, state.oversPerInnings, outcome, []);
    }
  }

  const predictionWindow = {
    cycleNumber: state.cycleNumber,
    innings: state.innings,
    openOver: state.startedOver + 1,
    lockedUpToOver: state.startedOver,
    oversPerInnings: state.oversPerInnings
  };

  return {
    ballData: ballBase,
    nextMatchState: state,
    completedOverSummary,
    inningsEnded,
    matchEnded,
    resultText,
    finishedInningsSnapshot,
    predictionWindow,
    overRunsHelper: (ballsInOver) => {
      const runs = ballsInOver.reduce((acc, b) => acc + b.totalRuns, 0);
      const wickets = ballsInOver.reduce((acc, b) => acc + (b.isWicket ? 1 : 0), 0);
      return { runs, wickets, bucket: getBucketForRuns(runs) };
    }
  };
}

export function computePredictionWindow(matchDoc) {
  const openOver = (matchDoc.startedOver || 0) + 1;
  const oversPerInnings = matchDoc.oversPerInnings || 20;
  return {
    cycleNumber: matchDoc.cycleNumber || 1,
    innings: matchDoc.innings || 1,
    openOver,
    lockedUpToOver: matchDoc.startedOver || 0,
    status: openOver <= oversPerInnings ? 'open' : 'closed',
    oversPerInnings
  };
}
