import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB, ensureIndexes } from '../src/config/db.js';
import * as models from '../src/models/index.js';
import { createServerInstance } from '../src/server.js';
import { ensureDemoMatch } from '../src/simulator/matchSimulator.js';

let mongod;
let instance;
const JWT_SECRET = 'phase-2-auth-test-secret-key-at-least-32-chars';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await ensureIndexes(models);

  instance = await createServerInstance({
    nodeEnv: 'test',
    mongoUri: mongod.getUri(),
    jwtSecret: JWT_SECRET,
    simulatorAutostart: false,
    aiProvider: 'none',
    redisUrl: ''
  });
});

beforeEach(async () => {
  await Promise.all([
    models.User.deleteMany({}),
    models.Match.deleteMany({}),
    models.Ball.deleteMany({}),
    models.Prediction.deleteMany({}),
    models.ChatMessage.deleteMany({})
  ]);
  await ensureDemoMatch(instance.env);
});

afterAll(async () => {
  if (instance) {
    instance.simulator.stopAll();
    await instance.wsHub.close();
    await new Promise((resolve) => instance.server.close(() => resolve()));
    await instance.redis.close();
  }
  await disconnectDB();
  if (mongod) await mongod.stop();
});

describe('Phase 2: Models, Authentication & Role-Based Authorization', () => {
  it('creates a fan account on signup, hashes password with bcrypt, and never exposes passwordHash', async () => {
    const res = await request(instance.app).post('/api/auth/signup').send({
      name: 'Aarav Patel',
      email: '  AARAV@Example.COM  ',
      password: 'strongPassword123'
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({
      name: 'Aarav Patel',
      email: 'aarav@example.com',
      role: 'fan'
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();

    const stored = await models.User.findOne({ email: 'aarav@example.com' }).select('+passwordHash');
    expect(stored).not.toBeNull();
    expect(stored.passwordHash).not.toBe('strongPassword123');
    expect(await bcrypt.compare('strongPassword123', stored.passwordHash)).toBe(true);
  });

  it('rejects duplicate normalized emails with 409 and invalid signup inputs with 400', async () => {
    const first = await request(instance.app).post('/api/auth/signup').send({
      name: 'Meera',
      email: 'meera@example.com',
      password: 'password123'
    });
    expect(first.status).toBe(201);

    const dup = await request(instance.app).post('/api/auth/signup').send({
      name: 'Meera Two',
      email: 'MEERA@EXAMPLE.COM',
      password: 'password456'
    });
    expect(dup.status).toBe(409);

    const badInput = await request(instance.app).post('/api/auth/signup').send({
      name: 'A',
      email: 'not-an-email',
      password: '123'
    });
    expect(badInput.status).toBe(400);
    expect(badInput.body.code).toBe('VALIDATION_ERROR');
  });

  it('logs in with valid credentials and rejects wrong password / unknown email with 401', async () => {
    await request(instance.app).post('/api/auth/signup').send({
      name: 'Vikram',
      email: 'vikram@example.com',
      password: 'correctPassword!'
    });

    const ok = await request(instance.app).post('/api/auth/login').send({
      email: 'VIKRAM@example.com',
      password: 'correctPassword!'
    });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    expect(ok.body.user.email).toBe('vikram@example.com');
    expect(ok.body.user.passwordHash).toBeUndefined();

    const wrongPw = await request(instance.app).post('/api/auth/login').send({
      email: 'vikram@example.com',
      password: 'wrongPassword!'
    });
    expect(wrongPw.status).toBe(401);

    const unknown = await request(instance.app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'correctPassword!'
    });
    expect(unknown.status).toBe(401);
  });

  it('rejects missing, malformed, forged, and expired JWT tokens on protected routes', async () => {
    const signup = await request(instance.app).post('/api/auth/signup').send({
      name: 'Kiran',
      email: 'kiran@example.com',
      password: 'password123'
    });
    const userId = signup.body.user.id;

    // Missing token
    const noToken = await request(instance.app).get('/api/auth/me');
    expect(noToken.status).toBe(401);

    // Malformed token
    const badToken = await request(instance.app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not.a.jwt');
    expect(badToken.status).toBe(401);

    // Forged signature token claiming admin
    const forgedToken = jwt.sign(
      { sub: userId, email: 'kiran@example.com', name: 'Kiran', role: 'admin' },
      'wrong-secret-key'
    );
    const forged = await request(instance.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${forgedToken}`)
      .send({});
    expect(forged.status).toBe(401);

    // Expired token
    const expiredToken = jwt.sign(
      { sub: userId, email: 'kiran@example.com', name: 'Kiran', role: 'fan' },
      JWT_SECRET,
      { expiresIn: -10 }
    );
    const expired = await request(instance.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);
  });

  it('blocks privilege escalation on signup and enforces admin role server-side', async () => {
    // Attempt to self-assign admin on public signup
    const escalated = await request(instance.app).post('/api/auth/signup').send({
      name: 'Escalator',
      email: 'escalate@example.com',
      password: 'password123',
      role: 'admin'
    });
    expect(escalated.status).toBe(201);
    expect(escalated.body.user.role).toBe('fan');

    // Fan cannot call admin-only /simulate -> 403
    const fanSim = await request(instance.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${escalated.body.token}`)
      .send({ action: 'ball' });
    expect(fanSim.status).toBe(403);

    // Seeded admin CAN call /simulate -> 200
    const adminHash = await bcrypt.hash('AdminSecret99!', instance.env.bcryptRounds);
    await models.User.create({
      name: 'Seeded Admin',
      email: 'admin@krikbuzz.live',
      passwordHash: adminHash,
      role: 'admin'
    });

    const adminLogin = await request(instance.app).post('/api/auth/login').send({
      email: 'admin@krikbuzz.live',
      password: 'AdminSecret99!'
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');

    const adminSim = await request(instance.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({ action: 'ball' });
    expect(adminSim.status).toBe(200);
  });

  it('enforces unique compound MongoDB indexes on Ball (matchId, seq) and Prediction (userId, matchId, cycle, innings, over)', async () => {
    // Ball duplicate (matchId, seq) -> 11000
    const baseBall = {
      matchId: 'demo',
      seq: 1,
      cycleNumber: 1,
      innings: 1,
      over: 1,
      ballInOver: 1,
      legalBallNumberInOver: 1,
      isLegal: true,
      runsOffBat: 4,
      extras: { type: 'none', runs: 0 },
      totalRuns: 4,
      isWicket: false,
      batter: 'R. Sharma',
      nonStriker: 'Y. Jaiswal',
      bowler: 'M. Starc',
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      outcome: '4',
      commentary: 'Four!',
      snapshot: { runs: 4, wickets: 0, legalBalls: 1, overs: '0.1', runRate: 24 }
    };
    const b1 = await models.Ball.create(baseBall);
    expect(b1.matchCycle).toBe(1);
    expect(b1.batterRuns).toBe(4);
    expect(b1.extrasType).toBe('none');
    expect(b1.deliveryNumber).toBe(1);
    expect(b1.commentaryStatus).toBe('pending');
    await expect(models.Ball.create(baseBall)).rejects.toMatchObject({ code: 11000 });

    // Prediction duplicate (userId, matchId, cycleNumber, innings, over) -> 11000
    const user = await models.User.create({
      name: 'Index User',
      email: 'index@example.com',
      passwordHash: 'hashed',
      role: 'fan'
    });
    const basePred = {
      matchId: 'demo',
      userId: user._id,
      userName: user.name,
      cycleNumber: 1,
      innings: 1,
      over: 2,
      bucket: '6-10'
    };
    const p1 = await models.Prediction.create(basePred);
    expect(p1.matchCycle).toBe(1);
    expect(p1.points).toBe(0);
    await expect(models.Prediction.create(basePred)).rejects.toMatchObject({ code: 11000 });
  });
});
