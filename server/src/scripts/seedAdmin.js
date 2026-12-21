import bcrypt from 'bcryptjs';
import { getEnv, validateProdEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

async function run() {
  const env = getEnv();
  validateProdEnv(env);

  if (!env.adminPassword || env.adminPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD (at least 8 chars) must be set to seed admin user.');
  }

  await connectDB(env.mongoUri);
  const email = env.adminEmail.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(env.adminPassword, env.bcryptRounds);

  const admin = await User.findOneAndUpdate(
    { email },
    {
      $set: {
        name: env.adminName,
        email,
        passwordHash,
        role: 'admin'
      }
    },
    { upsert: true, new: true }
  );

  console.log(`Admin account ready: ${admin.email} (role: ${admin.role})`);
  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Failed to seed admin:', err.message);
  await disconnectDB();
  process.exit(1);
});
