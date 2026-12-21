import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true, min: 1 },
    cycleNumber: { type: Number, required: true, min: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    // 1-indexed over number
    over: { type: Number, required: true, min: 1 },
    ballInOver: { type: Number, required: true, min: 1 },
    legalBallNumberInOver: { type: Number, required: true, min: 0, max: 6 },
    isLegal: { type: Boolean, required: true },
    runsOffBat: { type: Number, default: 0, min: 0 },
    extras: {
      type: {
        type: String,
        enum: ['none', 'wide', 'noBall', 'bye', 'legBye'],
        default: 'none'
      },
      runs: { type: Number, default: 0, min: 0 }
    },
    totalRuns: { type: Number, required: true, min: 0 },
    isWicket: { type: Boolean, default: false },
    wicketType: { type: String, default: null },
    dismissedPlayer: { type: String, default: null },
    batter: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    outcome: { type: String, required: true },
    commentary: { type: String, required: true },
    aiCommentary: { type: String, default: null },
    commentarySource: {
      type: String,
      enum: ['fallback', 'ai'],
      default: 'fallback'
    },
    inningsEnded: { type: Boolean, default: false },
    matchEnded: { type: Boolean, default: false },
    resultText: { type: String, default: null },
    snapshot: {
      runs: { type: Number, required: true },
      wickets: { type: Number, required: true },
      legalBalls: { type: Number, required: true },
      overs: { type: String, required: true },
      runRate: { type: Number, required: true },
      target: { type: Number, default: null },
      requiredRunRate: { type: Number, default: null }
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

ballSchema.virtual('matchCycle').get(function () {
  return this.cycleNumber;
});
ballSchema.virtual('deliveryNumber').get(function () {
  return this.ballInOver;
});
ballSchema.virtual('batterRuns').get(function () {
  return this.runsOffBat;
});
ballSchema.virtual('extrasType').get(function () {
  return this.extras?.type ?? 'none';
});
ballSchema.virtual('dismissalType').get(function () {
  return this.wicketType ?? null;
});
ballSchema.virtual('commentaryStatus').get(function () {
  return this.aiCommentary ? 'ready' : 'pending';
});
ballSchema.virtual('timestamp').get(function () {
  return this.createdAt;
});

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycleNumber: 1, innings: 1, over: 1 });

export const Ball = mongoose.models.Ball || mongoose.model('Ball', ballSchema);
