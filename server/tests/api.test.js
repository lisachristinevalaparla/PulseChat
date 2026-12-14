process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';

import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/index.js';

let mongoServer;
let usingLocalFallback = false;

beforeAll(async () => {
  try {
    mongoServer = await MongoMemoryServer.create({
      instance: { launchTimeout: 30000 },
    });
    await mongoose.connect(mongoServer.getUri());
  } catch {
    usingLocalFallback = true;
    await mongoose.connect(
      process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/pulse_test'
    );
    await mongoose.connection.dropDatabase();
  }
});

afterAll(async () => {
  if (usingLocalFallback && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Pulse Server API (Auth, Protected Routes, Messaging, Authorization)', () => {
  let userACookie;
  let userAToken;
  let userAId;
  let userBCookie;
  let userBId;
  let userCCookie;
  let convId;

  it('registers two users and returns 201 with httpOnly cookie', async () => {
    const resA = await request(app).post('/api/auth/register').send({
      name: 'Alice Test',
      username: 'alicetest',
      email: 'alice@test.dev',
      password: 'Password123!',
    });
    expect(resA.status).toBe(201);
    expect(resA.body.success).toBe(true);
    expect(resA.body.user.username).toBe('alicetest');
    userAId = resA.body.user._id;
    userACookie = resA.headers['set-cookie']?.[0];
    expect(userACookie).toBeTruthy();

    const resB = await request(app).post('/api/auth/register').send({
      name: 'Bob Test',
      username: 'bobtest',
      email: 'bob@test.dev',
      password: 'Password123!',
    });
    expect(resB.status).toBe(201);
    userBId = resB.body.user._id;
    userBCookie = resB.headers['set-cookie']?.[0];
  });

  it('logs in via web (cookie) and native (Bearer token)', async () => {
    const webRes = await request(app).post('/api/auth/login').send({
      email: 'alice@test.dev',
      password: 'Password123!',
    });
    expect(webRes.status).toBe(200);
    expect(webRes.body.token).toBeUndefined();

    const natRes = await request(app)
      .post('/api/auth/login')
      .set('x-native-app', 'true')
      .send({
        email: 'alice@test.dev',
        password: 'Password123!',
      });
    expect(natRes.status).toBe(200);
    expect(natRes.body.token).toBeTruthy();
    userAToken = natRes.body.token;
  });

  it('protects /api/auth/me and accepts cookie or Bearer token', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const cookieRes = await request(app).get('/api/auth/me').set('Cookie', userACookie);
    expect(cookieRes.status).toBe(200);
    expect(cookieRes.body.user._id).toBe(userAId);

    const bearerRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(bearerRes.status).toBe(200);
    expect(bearerRes.body.user._id).toBe(userAId);
  });

  it('creates a conversation and sends a message', async () => {
    const convRes = await request(app)
      .post('/api/conversations')
      .set('Cookie', userACookie)
      .send({ userId: userBId });
    expect([200, 201]).toContain(convRes.status);
    convId = convRes.body.conversation._id;

    const msgRes = await request(app)
      .post('/api/messages')
      .set('Cookie', userACookie)
      .send({ conversationId: convId, text: 'Hello Bob!' });
    expect(msgRes.status).toBe(201);
    expect(msgRes.body.message.text).toBe('Hello Bob!');

    const listRes = await request(app)
      .get(`/api/messages/${convId}`)
      .set('Cookie', userBCookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.messages.length).toBe(1);
  });

  it('denies unauthorized user from reading or sending in another conversation', async () => {
    const resC = await request(app).post('/api/auth/register').send({
      name: 'Charlie Test',
      username: 'charlietest',
      email: 'charlie@test.dev',
      password: 'Password123!',
    });
    userCCookie = resC.headers['set-cookie']?.[0];

    const readAttempt = await request(app)
      .get(`/api/messages/${convId}`)
      .set('Cookie', userCCookie);
    expect([403, 404]).toContain(readAttempt.status);

    const sendAttempt = await request(app)
      .post('/api/messages')
      .set('Cookie', userCCookie)
      .send({ conversationId: convId, text: 'Intruder!' });
    expect([403, 404]).toContain(sendAttempt.status);
  });
});
