import mongoose from 'mongoose';

let connectPromise = null;

export async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (connectPromise) {
    return connectPromise;
  }

  mongoose.set('strictQuery', true);
  connectPromise = mongoose
    .connect(uri, {
      maxPoolSize: 20,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000
    })
    .then(() => mongoose.connection)
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
}

export async function disconnectDB() {
  connectPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function ensureIndexes(models) {
  const mongooseModels = Object.values(models).filter((m) => typeof m?.init === 'function');
  await Promise.all(mongooseModels.map((model) => model.init()));
}
