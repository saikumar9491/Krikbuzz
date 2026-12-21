import mongoose from 'mongoose';

export const PREDICTION_BUCKETS = Object.freeze(['0-5', '6-10', '11+']);

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    cycleNumber: { type: Number, required: true, min: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true, min: 1 },
    bucket: {
      type: String,
      enum: PREDICTION_BUCKETS,
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'scored', 'void'],
      default: 'pending'
    },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, enum: [...PREDICTION_BUCKETS, null], default: null },
    pointsAwarded: { type: Number, default: 0 },
    settledAt: { type: Date, default: null }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

predictionSchema.virtual('matchCycle').get(function () {
  return this.cycleNumber;
});
predictionSchema.virtual('points').get(function () {
  return this.pointsAwarded;
});

// Guarantees at most one prediction per fan per over in a given match cycle & innings
predictionSchema.index(
  { matchId: 1, userId: 1, cycleNumber: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycleNumber: 1, innings: 1, over: 1, status: 1 });

export const Prediction =
  mongoose.models.Prediction || mongoose.model('Prediction', predictionSchema);
