import mongoose from 'mongoose';

const overSummarySchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true },
    cycleNumber: { type: Number, required: true, min: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true, min: 1 },
    battingTeam: { type: String, required: true },
    bowler: { type: String, required: true },
    runs: { type: Number, required: true, default: 0 },
    wickets: { type: Number, required: true, default: 0 },
    legalBalls: { type: Number, required: true, default: 0 },
    bucket: {
      type: String,
      enum: ['0-5', '6-10', '11+'],
      required: true
    },
    ballOutcomes: { type: [String], default: [] },
    settled: { type: Boolean, default: false },
    settledAt: { type: Date, default: null }
  },
  { timestamps: true }
);

overSummarySchema.index(
  { matchId: 1, cycleNumber: 1, innings: 1, over: 1 },
  { unique: true }
);

export const OverSummary =
  mongoose.models.OverSummary || mongoose.model('OverSummary', overSummarySchema);
