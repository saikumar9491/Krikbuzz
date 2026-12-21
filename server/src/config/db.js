import mongoose from 'mongoose';

let connected = false;

export async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }
  if (connected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10000
  });
  connected = true;
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  connected = false;
}

export async function ensureIndexes(models) {
  const mongooseModels = Object.values(models).filter((m) => typeof m?.init === 'function');
  await Promise.all(mongooseModels.map((model) => model.init()));
}
