import mongoose from 'mongoose';

const batterStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    team: { type: String, required: true },
    innings: { type: Number, required: true },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
    dismissal: { type: String, default: null },
    battingOrder: { type: Number, default: 0 }
  },
  { _id: false }
);

const bowlerStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    team: { type: String, required: true },
    innings: { type: Number, required: true },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    economy: { type: Number, default: 0 }
  },
  { _id: false }
);

const inningsStateSchema = new mongoose.Schema(
  {
    innings: { type: Number, required: true },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: Number, default: 0 },
    extras: {
      total: { type: Number, default: 0 },
      wide: { type: Number, default: 0 },
      noBall: { type: Number, default: 0 },
      bye: { type: Number, default: 0 },
      legBye: { type: Number, default: 0 }
    },
    striker: { type: String, default: null },
    nonStriker: { type: String, default: null },
    currentBowler: { type: String, default: null },
    nextBatterIndex: { type: Number, default: 2 },
    bowlerRotationIndex: { type: Number, default: 0 },
    batters: { type: [batterStatSchema], default: [] },
    bowlers: { type: [bowlerStatSchema], default: [] },
    fallOfWickets: {
      type: [
        new mongoose.Schema(
          {
            wicketNumber: Number,
            batter: String,
            score: Number,
            over: String,
            dismissal: String
          },
          { _id: false }
        )
      ],
      default: []
    },
    completed: { type: Boolean, default: false }
  },
  { _id: false }
);

const inningsSummarySchema = new mongoose.Schema(
  {
    cycleNumber: { type: Number, required: true },
    innings: { type: Number, required: true },
    battingTeam: { type: String, required: true },
    runs: { type: Number, required: true },
    wickets: { type: Number, required: true },
    overs: { type: String, required: true },
    runRate: { type: Number, default: 0 },
    headline: { type: String, required: true },
    summary: { type: String, default: '' },
    highlights: { type: [String], default: [] },
    topScorer: { type: mongoose.Schema.Types.Mixed, default: null },
    bestBowler: { type: mongoose.Schema.Types.Mixed, default: null },
    biggestOver: { type: mongoose.Schema.Types.Mixed, default: null },
    turningPoints: { type: [mongoose.Schema.Types.Mixed], default: [] },
    generatedBy: { type: String, default: 'deterministic' },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    players: { type: [String], default: [] },
    bowlers: { type: [String], default: [] }
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true
    },
    title: { type: String, required: true },
    venue: { type: String, default: 'Wankhede Stadium, Mumbai' },
    format: { type: String, default: 'T20' },
    isSimulated: { type: Boolean, default: true },
    oversPerInnings: { type: Number, default: 20, min: 1, max: 50 },
    status: {
      type: String,
      enum: ['live', 'paused', 'completed'],
      default: 'live'
    },
    teams: {
      type: [teamSchema],
      default: []
    },
    cycleNumber: { type: Number, default: 1, min: 1 },
    innings: { type: Number, enum: [1, 2], default: 1 },
    // 1-indexed over currently in progress (once first ball of that over is bowled, over <= startedOver is locked)
    startedOver: { type: Number, default: 0, min: 0 },
    currentOver: { type: Number, default: 1, min: 1 },
    legalBallsInOver: { type: Number, default: 0, min: 0, max: 6 },
    target: { type: Number, default: null },
    // Strictly increasing integer sequence across innings, match cycles, and restarts
    lastSeq: { type: Number, default: 0, min: 0 },
    // Shared authoritative coordination counter touched in transactional prediction writes
    predictionRevision: { type: Number, default: 0, min: 0 },
    scorecard: {
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      legalBalls: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      runRate: { type: Number, default: 0 },
      requiredRunRate: { type: Number, default: null },
      target: { type: Number, default: null },
      battingTeam: { type: String, default: '' },
      bowlingTeam: { type: String, default: '' },
      striker: { type: String, default: null },
      nonStriker: { type: String, default: null },
      currentBowler: { type: String, default: null },
      extras: {
        total: { type: Number, default: 0 },
        wide: { type: Number, default: 0 },
        noBall: { type: Number, default: 0 },
        bye: { type: Number, default: 0 },
        legBye: { type: Number, default: 0 }
      },
      lastBallOutcome: { type: String, default: null },
      thisOver: { type: [String], default: [] },
      topBatter: { type: mongoose.Schema.Types.Mixed, default: null },
      topBowler: { type: mongoose.Schema.Types.Mixed, default: null }
    },
    inningsData: { type: [inningsStateSchema], default: [] },
    inningsSummaries: { type: [inningsSummarySchema], default: [] },
    lastResult: { type: String, default: null },
    simulatorConfig: {
      running: { type: Boolean, default: true },
      intervalMs: { type: Number, default: 2500 }
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

matchSchema.virtual('matchCycle').get(function () {
  return this.cycleNumber;
});
matchSchema.virtual('nextSeq').get(function () {
  return (this.lastSeq || 0) + 1;
});
matchSchema.virtual('legalDeliveryCount').get(function () {
  return this.scorecard?.legalBalls ?? 0;
});

export const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);
