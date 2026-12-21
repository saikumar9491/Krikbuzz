import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { conflict, unauthorized } from '../utils/errors.js';

export function sanitizeUser(user) {
  return {
    id: String(user._id || user.id),
    name: user.name,
    email: user.email,
    role: user.role
  };
}

export async function signupUser({ email, password, name }, env) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw conflict('An account with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  // Role is ALWAYS 'fan' on public signup; client-supplied roles are ignored.
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'fan'
  });

  const safeUser = sanitizeUser(user);
  const token = signToken(safeUser, env);
  return { token, user: safeUser };
}

export async function loginUser({ email, password }, env) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw unauthorized('Invalid email or password');
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw unauthorized('Invalid email or password');
  }

  const safeUser = sanitizeUser(user);
  const token = signToken(safeUser, env);
  return { token, user: safeUser };
}
