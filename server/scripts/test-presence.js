import 'dotenv/config';
import http from 'http';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { io as ClientIO } from 'socket.io-client';
import User from '../src/models/User.js';
import {
  initSocket,
  getOnlineUsers,
  getUserSocketCount,
  isUserOnline,
} from '../src/sockets/index.js';

// Setup standalone test server on a test port
const TEST_PORT = 5055;
const app = express();
const server = http.createServer(app);

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const waitFor = (emitter, event, timeout = 3000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for event: ${event}`)), timeout);
    emitter.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });

async function runPresenceTests() {
  console.log('🧪 Starting Presence & Multi-Tab Automated Test Suite...\n');

  // 1. Connect to MongoDB
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pulse';
  await mongoose.connect(mongoUri);
  console.log('✅ Connected to MongoDB');

  // 2. Initialise Socket.io on test server
  initSocket(server);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`✅ Test Socket server running on http://localhost:${TEST_PORT}\n`);

  // 3. Find test users: Alex and Maya
  const userAlex = (await User.findOne({ email: 'alex@pulse.dev' })) || (await User.findOne({}));
  const userMaya =
    (await User.findOne({ email: 'maya@pulse.dev' })) ||
    (await User.findOne({ _id: { $ne: userAlex._id } }));

  if (!userAlex || !userMaya) {
    throw new Error('Test users not found in DB. Please run seed script first.');
  }

  const alexId = userAlex._id.toString();
  const mayaId = userMaya._id.toString();

  // Reset initial DB state to offline for a clean baseline
  await User.updateMany(
    { _id: { $in: [alexId, mayaId] } },
    { isOnline: false, lastSeen: new Date(Date.now() - 100000) }
  );

  const alexToken = jwt.sign({ userId: alexId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const mayaToken = jwt.sign({ userId: mayaId }, process.env.JWT_SECRET, { expiresIn: '1h' });

  const clientUrl = `http://localhost:${TEST_PORT}`;

  const createClient = (token) => {
    return ClientIO(clientUrl, {
      extraHeaders: {
        Cookie: `token=${token}`,
      },
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
      autoConnect: false,
    });
  };

  let passes = 0;
  let failures = 0;

  const assert = (condition, description) => {
    if (condition) {
      console.log(`  ✅ PASS: ${description}`);
      passes++;
    } else {
      console.error(`  ❌ FAIL: ${description}`);
      failures++;
    }
  };

  try {
    // ── TEST 1: User A Tab 1 Connects (0 -> 1 count) ──────────────────────────
    console.log('🔹 Test 1: User A (Alex) Tab 1 connects (0 -> 1 transition)');
    const alexTab1 = createClient(alexToken);

    const presenceListPromise = waitFor(alexTab1, 'presence:list');
    const onlineEventPromise = waitFor(alexTab1, 'presence:online');

    alexTab1.connect();
    const alexReceivedPresenceList = await presenceListPromise;
    const alexReceivedOnlineEvent = await onlineEventPromise;

    await delay(100);

    assert(
      alexReceivedPresenceList && alexReceivedPresenceList.includes(alexId),
      'Client receives presence:list on connect containing own userId'
    );
    assert(
      alexReceivedOnlineEvent &&
        (alexReceivedOnlineEvent.userId === alexId || alexReceivedOnlineEvent === alexId),
      'presence:online event emitted when count transitions 0 -> 1'
    );
    assert(getUserSocketCount(alexId) === 1, 'userSocketCount map records count = 1 for Alex');
    assert(isUserOnline(alexId) === true, 'isUserOnline returns true for Alex');

    const alexDbAfterConnect = await User.findById(alexId);
    assert(alexDbAfterConnect.isOnline === true, 'DB updated to isOnline: true for Alex');

    // ── TEST 2: User B Tab 1 Connects (Maya joins) ───────────────────────────
    console.log('\n🔹 Test 2: User B (Maya) Tab 1 connects');
    const alexReceivedMayaOnlinePromise = new Promise((resolve) => {
      alexTab1.on('presence:online', (data) => {
        if ((data.userId || data) === mayaId) resolve(data);
      });
    });

    const mayaTab1 = createClient(mayaToken);
    const mayaPresenceListPromise = waitFor(mayaTab1, 'presence:list');

    mayaTab1.connect();
    const mayaReceivedPresenceList = await mayaPresenceListPromise;
    const alexReceivedMayaOnline = await alexReceivedMayaOnlinePromise;

    await delay(100);

    assert(
      mayaReceivedPresenceList &&
        mayaReceivedPresenceList.includes(alexId) &&
        mayaReceivedPresenceList.includes(mayaId),
      'Maya receives presence:list containing both currently online users (Alex & Maya)'
    );
    assert(
      alexReceivedMayaOnline &&
        (alexReceivedMayaOnline.userId === mayaId || alexReceivedMayaOnline === mayaId),
      'Alex receives presence:online broadcast when Maya connects'
    );

    const mayaDb = await User.findById(mayaId);
    assert(mayaDb.isOnline === true, 'DB updated to isOnline: true for Maya');

    // ── TEST 3: User A Tab 2 Connects (Multi-Tab: 1 -> 2 count) ───────────────
    console.log('\n🔹 Test 3: User A (Alex) Tab 2 connects (multi-tab: 1 -> 2 count)');
    let alexDuplicateOnlineEmitted = false;

    const duplicateListener = (data) => {
      if ((data.userId || data) === alexId) {
        alexDuplicateOnlineEmitted = true;
      }
    };
    mayaTab1.on('presence:online', duplicateListener);

    const alexTab2 = createClient(alexToken);
    const tab2ConnectPromise = waitFor(alexTab2, 'connect');
    alexTab2.connect();
    await tab2ConnectPromise;
    await delay(300);

    mayaTab1.off('presence:online', duplicateListener);

    assert(getUserSocketCount(alexId) === 2, 'userSocketCount increments to 2 for Alex (2 tabs open)');
    assert(
      !alexDuplicateOnlineEmitted,
      'No duplicate presence:online emitted when socket count goes 1 -> 2'
    );

    // ── TEST 4: User A Closes Tab 1 (Multi-Tab safety: 2 -> 1 count) ───────────
    console.log('\n🔹 Test 4: User A (Alex) closes Tab 1 (count goes 2 -> 1, status MUST remain online)');
    let mayaReceivedPrematureOffline = false;

    mayaTab1.on('presence:offline', (data) => {
      if ((data.userId || data) === alexId) {
        mayaReceivedPrematureOffline = true;
      }
    });

    alexTab1.disconnect();
    await delay(300);

    assert(getUserSocketCount(alexId) === 1, 'userSocketCount decrements to 1 for Alex (Tab 2 still open)');
    assert(isUserOnline(alexId) === true, 'Alex is still marked online (count > 0)');
    assert(
      !mayaReceivedPrematureOffline,
      'NO presence:offline event emitted while Alex still has an active tab open'
    );

    const alexDbStillOnline = await User.findById(alexId);
    assert(alexDbStillOnline.isOnline === true, 'DB still shows isOnline: true for Alex');

    // ── TEST 5: User A Closes Tab 2 (1 -> 0 count transition) ─────────────────
    console.log('\n🔹 Test 5: User A (Alex) closes last tab (Tab 2: 1 -> 0 transition)');
    const mayaReceivedAlexOfflinePromise = new Promise((resolve) => {
      mayaTab1.on('presence:offline', (data) => {
        if ((data.userId || data) === alexId) resolve(data);
      });
    });

    alexTab2.disconnect();
    const alexFinalOfflineEvent = await mayaReceivedAlexOfflinePromise;
    await delay(200);

    assert(getUserSocketCount(alexId) === 0, 'userSocketCount drops to 0 for Alex');
    assert(isUserOnline(alexId) === false, 'isUserOnline returns false for Alex');
    assert(
      alexFinalOfflineEvent &&
        (alexFinalOfflineEvent.userId === alexId || alexFinalOfflineEvent === alexId),
      'presence:offline event emitted when count goes back to 0'
    );
    assert(
      alexFinalOfflineEvent?.lastSeen !== undefined,
      'presence:offline event payload contains lastSeen timestamp'
    );

    const alexDbOffline = await User.findById(alexId);
    assert(alexDbOffline.isOnline === false, 'DB updated to isOnline: false for Alex');
    assert(
      alexDbOffline.lastSeen && new Date(alexDbOffline.lastSeen).getTime() > Date.now() - 5000,
      'DB updated with fresh lastSeen timestamp'
    );

    // ── TEST 6: User B Closes Tab 1 (1 -> 0 transition) ──────────────────────
    console.log('\n🔹 Test 6: User B (Maya) disconnects');
    mayaTab1.disconnect();
    await delay(300);

    assert(getUserSocketCount(mayaId) === 0, 'userSocketCount drops to 0 for Maya');
    assert(isUserOnline(mayaId) === false, 'Maya is now offline');

    const mayaDbOffline = await User.findById(mayaId);
    assert(mayaDbOffline.isOnline === false, 'DB updated to isOnline: false for Maya');
    assert(
      mayaDbOffline.lastSeen && new Date(mayaDbOffline.lastSeen).getTime() > Date.now() - 5000,
      'Maya lastSeen updated in DB'
    );

    alexTab1.disconnect();
    alexTab2.disconnect();
    mayaTab1.disconnect();
  } finally {
    server.close();
    await mongoose.disconnect();
  }

  console.log(`\n========================================`);
  console.log(`Presence Test Suite Results:`);
  console.log(`  Passed: ${passes}`);
  console.log(`  Failed: ${failures}`);
  console.log(`========================================\n`);

  if (failures > 0) {
    process.exit(1);
  }
}

runPresenceTests().catch((err) => {
  console.error('❌ Test runner failed:', err);
  process.exit(1);
});
