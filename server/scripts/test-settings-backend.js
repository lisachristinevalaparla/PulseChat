import dotenv from 'dotenv';
dotenv.config({ path: new URL('../.env', import.meta.url) });
import http from 'http';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { io as ClientIO } from 'socket.io-client';
import User from '../src/models/User.js';
import Conversation from '../src/models/Conversation.js';
import Message from '../src/models/Message.js';
import settingsRouter from '../src/routes/settings.js';
import userRouter from '../src/routes/user.js';
import messageRouter from '../src/routes/message.js';
import conversationRouter from '../src/routes/conversation.js';
import { initSocket } from '../src/sockets/index.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

const TEST_PORT = 5072;
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: true, credentials: true }));

app.use('/api/settings', settingsRouter);
app.use('/api/users', userRouter);
app.use('/api/messages', messageRouter);
app.use('/api/conversations', conversationRouter);
app.use(errorHandler);

const server = http.createServer(app);

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runSettingsTestSuite() {
  console.log('🧪 Starting Settings Backend & Privacy Enforcement Test Suite...\n');

  // 1. Connect to MongoDB
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pulse';
  await mongoose.connect(mongoUri);
  console.log('✅ Connected to MongoDB');

  // 2. Initialize Socket.io on server
  initSocket(server);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`✅ Test server running on http://localhost:${TEST_PORT}\n`);

  const baseUrl = `http://localhost:${TEST_PORT}/api`;
  const socketUrl = `http://localhost:${TEST_PORT}`;

  // 3. Setup test users: Alice & Bob
  let alice = await User.findOne({ email: 'alice_settings@pulse.dev' });
  let bob = await User.findOne({ email: 'bob_settings@pulse.dev' });

  if (alice) await User.deleteOne({ _id: alice._id });
  if (bob) await User.deleteOne({ _id: bob._id });

  alice = await User.create({
    name: 'Alice Settings',
    username: 'alice_settings',
    email: 'alice_settings@pulse.dev',
    passwordHash: 'dummy_hash',
  });

  bob = await User.create({
    name: 'Bob Settings',
    username: 'bob_settings',
    email: 'bob_settings@pulse.dev',
    passwordHash: 'dummy_hash',
  });

  const aliceId = alice._id.toString();
  const bobId = bob._id.toString();

  const makeToken = (user) =>
    jwt.sign(
      { userId: user._id.toString(), tokenVersion: user.tokenVersion || 0 },
      process.env.JWT_SECRET || 'super_secret_jwt_key_at_least_32_characters_long_for_pulse_chat',
      { expiresIn: '1h' }
    );

  const aliceToken = makeToken(alice);
  const bobToken = makeToken(bob);

  const aliceHeaders = {
    Cookie: `token=${aliceToken}`,
    'Content-Type': 'application/json',
  };

  const bobHeaders = {
    Cookie: `token=${bobToken}`,
    'Content-Type': 'application/json',
  };

  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`  ✅ [PASS] ${message}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  // ── TEST 1: GET /api/settings returns all 13 defaults ───────────────────────
  console.log('--- Test 1: GET /api/settings default values ---');
  {
    const res = await fetch(`${baseUrl}/settings`, {
      method: 'GET',
      headers: aliceHeaders,
    });
    const data = await res.json();

    assert(res.status === 200, 'Returns 200 OK');
    assert(data.success === true, 'Response has success: true');
    assert(data.settings.theme === 'dark', 'Default theme is "dark"');
    assert(data.settings.accentColor === 'violet', 'Default accentColor is "violet"');
    assert(data.settings.enterToSend === true, 'Default enterToSend is true');
    assert(data.settings.readReceipts === true, 'Default readReceipts is true');
    assert(data.settings.lastSeenVisibility === 'everyone', 'Default lastSeenVisibility is "everyone"');
    assert(data.settings.onlineStatusVisible === true, 'Default onlineStatusVisible is true');
    assert(data.settings.notificationsEnabled === true, 'Default notificationsEnabled is true');
    assert(data.settings.notificationSound === true, 'Default notificationSound is true');
    assert(data.settings.chatWallpaper === 'default', 'Default chatWallpaper is "default"');
    assert(data.settings.fontSize === 'md', 'Default fontSize is "md"');
    assert(data.settings.reducedMotion === false, 'Default reducedMotion is false');
    assert(data.settings.enable3DEffects === true, 'Default enable3DEffects is true');
    assert(data.settings.compactMode === false, 'Default compactMode is false');
  }

  // ── TEST 2: PATCH /api/settings partial updates ─────────────────────────────
  console.log('\n--- Test 2: PATCH /api/settings partial updates ---');
  {
    const patchPayload = {
      accentColor: 'rose',
      theme: 'light',
      fontSize: 'lg',
      compactMode: true,
      reducedMotion: true,
    };

    const res = await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: aliceHeaders,
      body: JSON.stringify(patchPayload),
    });
    const data = await res.json();

    assert(res.status === 200, 'Returns 200 OK for partial update');
    assert(data.success === true, 'Response has success: true');
    assert(data.settings.accentColor === 'rose', 'accentColor updated to "rose"');
    assert(data.settings.theme === 'light', 'theme updated to "light"');
    assert(data.settings.fontSize === 'lg', 'fontSize updated to "lg"');
    assert(data.settings.compactMode === true, 'compactMode updated to true');
    assert(data.settings.reducedMotion === true, 'reducedMotion updated to true');
    // Unchanged fields preserve defaults
    assert(data.settings.enterToSend === true, 'Unchanged enterToSend remains true');
    assert(data.settings.readReceipts === true, 'Unchanged readReceipts remains true');
  }

  // ── TEST 3: PATCH /api/settings validation rejects invalid values ───────────
  console.log('\n--- Test 3: Validation checks on PATCH /api/settings ---');
  {
    const invalidTheme = await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: aliceHeaders,
      body: JSON.stringify({ theme: 'superdark' }),
    });
    assert(invalidTheme.status === 400, 'Rejects invalid theme enum with 400 Bad Request');

    const invalidAccent = await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: aliceHeaders,
      body: JSON.stringify({ accentColor: 'magenta' }),
    });
    assert(invalidAccent.status === 400, 'Rejects invalid accentColor enum with 400 Bad Request');

    const invalidLastSeen = await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: aliceHeaders,
      body: JSON.stringify({ lastSeenVisibility: 'nobody_except_me' }),
    });
    assert(invalidLastSeen.status === 400, 'Rejects invalid lastSeenVisibility enum with 400 Bad Request');

    const invalidType = await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: aliceHeaders,
      body: JSON.stringify({ readReceipts: 'yes_please' }),
    });
    assert(invalidType.status === 400, 'Rejects non-boolean readReceipts with 400 Bad Request');
  }

  // ── TEST 4: Privacy enforcement – readReceipts: false ───────────────────────
  console.log('\n--- Test 4: Privacy enforcement – readReceipts: false ---');
  {
    // Bob sends a message to Alice
    let conv = await Conversation.create({
      participants: [aliceId, bobId],
      isGroup: false,
    });

    const msg = await Message.create({
      conversationId: conv._id,
      sender: bobId,
      text: 'Hey Alice, do you see this?',
      readBy: [bobId],
      status: 'sent',
    });

    // Alice turns OFF readReceipts
    await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: aliceHeaders,
      body: JSON.stringify({ readReceipts: false }),
    });

    // Bob connects to socket to listen for read receipts
    const bobSocket = ClientIO(socketUrl, {
      extraHeaders: { cookie: `token=${bobToken}` },
      transports: ['websocket'],
    });
    await new Promise((resolve) => bobSocket.on('connect', resolve));

    let bobReceivedReadReceipt = false;
    bobSocket.on('message:read', () => {
      bobReceivedReadReceipt = true;
    });

    // Alice connects and marks message as read
    const aliceSocket = ClientIO(socketUrl, {
      extraHeaders: { cookie: `token=${aliceToken}` },
      transports: ['websocket'],
    });
    await new Promise((resolve) => aliceSocket.on('connect', resolve));

    aliceSocket.emit('message:read', { messageId: msg._id.toString() });
    await delay(300);

    assert(bobReceivedReadReceipt === false, 'Bob did NOT receive message:read because Alice disabled read receipts');

    // Also test REST PATCH /api/messages/:id/read
    bobReceivedReadReceipt = false;
    await fetch(`${baseUrl}/messages/${msg._id}/read`, {
      method: 'PATCH',
      headers: aliceHeaders,
    });
    await delay(200);

    assert(bobReceivedReadReceipt === false, 'REST read endpoint also respects readReceipts: false');

    aliceSocket.disconnect();
    bobSocket.disconnect();
  }

  // ── TEST 5: Privacy enforcement – onlineStatusVisible: false ────────────────
  console.log('\n--- Test 5: Privacy enforcement – onlineStatusVisible: false ---');
  {
    // Alice sets onlineStatusVisible = false
    await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: aliceHeaders,
      body: JSON.stringify({ onlineStatusVisible: false }),
    });

    // Bob connects first
    const bobSocket = ClientIO(socketUrl, {
      extraHeaders: { cookie: `token=${bobToken}` },
      transports: ['websocket'],
    });
    await new Promise((resolve) => bobSocket.on('connect', resolve));

    let bobSawAliceOnline = false;
    bobSocket.on('presence:online', (data) => {
      if (data.userId === aliceId) {
        bobSawAliceOnline = true;
      }
    });

    // Alice connects
    const aliceSocket = ClientIO(socketUrl, {
      extraHeaders: { cookie: `token=${aliceToken}` },
      transports: ['websocket'],
    });
    await new Promise((resolve) => aliceSocket.on('connect', resolve));
    await delay(300);

    assert(bobSawAliceOnline === false, 'presence:online was NOT emitted to Bob because Alice hid online status');

    // Bob requests presence list on fresh connect
    const bobSocket2 = ClientIO(socketUrl, {
      extraHeaders: { cookie: `token=${bobToken}` },
      transports: ['websocket'],
    });
    const presenceList = await new Promise((resolve) => {
      bobSocket2.on('presence:list', resolve);
    });

    assert(!presenceList.includes(aliceId), 'Alice is NOT in presence:list for Bob when onlineStatusVisible is false');

    aliceSocket.disconnect();
    bobSocket.disconnect();
    bobSocket2.disconnect();
  }

  // ── TEST 6: Privacy enforcement – lastSeenVisibility: 'nobody' ─────────────
  console.log('\n--- Test 6: Privacy enforcement – lastSeenVisibility: "nobody" ---');
  {
    // Alice sets lastSeenVisibility = 'nobody' and onlineStatusVisible = true
    await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: aliceHeaders,
      body: JSON.stringify({ lastSeenVisibility: 'nobody', onlineStatusVisible: true }),
    });

    // Bob connects to listen for presence:offline
    const bobSocket = ClientIO(socketUrl, {
      extraHeaders: { cookie: `token=${bobToken}` },
      transports: ['websocket'],
    });
    await new Promise((resolve) => bobSocket.on('connect', resolve));

    let offlinePayload = null;
    bobSocket.on('presence:offline', (data) => {
      if (data.userId === aliceId) {
        offlinePayload = data;
      }
    });

    // Alice connects and then disconnects
    const aliceSocket = ClientIO(socketUrl, {
      extraHeaders: { cookie: `token=${aliceToken}` },
      transports: ['websocket'],
    });
    await new Promise((resolve) => aliceSocket.on('connect', resolve));
    await delay(100);

    aliceSocket.disconnect();
    await delay(300);

    assert(Boolean(offlinePayload), 'presence:offline was emitted for Alice');
    assert(offlinePayload.lastSeen === null, 'Alice lastSeen in presence:offline is null because lastSeenVisibility is "nobody"');

    // Also check GET /api/users and GET /api/users/:id
    const usersRes = await fetch(`${baseUrl}/users`, {
      method: 'GET',
      headers: bobHeaders,
    });
    const usersData = await usersRes.json();
    const aliceFromList = usersData.users.find((u) => u._id === aliceId);

    assert(Boolean(aliceFromList), 'Alice returned in users list');
    assert(aliceFromList.lastSeen === null, 'GET /api/users masks Alice lastSeen as null for Bob');

    const aliceDetailRes = await fetch(`${baseUrl}/users/${aliceId}`, {
      method: 'GET',
      headers: bobHeaders,
    });
    const aliceDetailData = await aliceDetailRes.json();
    assert(aliceDetailData.user.lastSeen === null, 'GET /api/users/:id masks Alice lastSeen as null for Bob');

    bobSocket.disconnect();
  }

  console.log(`\n🎉 All ${passed}/${total} Settings & Privacy tests PASSED!\n`);

  // Cleanup
  await User.deleteMany({ _id: { $in: [aliceId, bobId] } });
  await Conversation.deleteMany({ participants: { $in: [aliceId, bobId] } });
  await Message.deleteMany({ sender: { $in: [aliceId, bobId] } });

  await server.close();
  await mongoose.disconnect();
  process.exit(0);
}

runSettingsTestSuite().catch((err) => {
  console.error('❌ Settings test suite failed:', err);
  server.close();
  mongoose.disconnect();
  process.exit(1);
});
