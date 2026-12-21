export const BUCKETS = Object.freeze(['0-5', '6-10', '11+']);

export function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePredictionBucket(predictedBucket, actualBucket) {
  const predictedIdx = BUCKETS.indexOf(predictedBucket);
  const actualIdx = BUCKETS.indexOf(actualBucket);
  if (predictedIdx === -1 || actualIdx === -1) return 0;

  const distance = Math.abs(predictedIdx - actualIdx);
  if (distance === 0) return 10;
  if (distance === 1) return 3;
  return 0;
}
