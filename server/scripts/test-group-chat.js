import 'dotenv/config';
import http from 'http';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { io as ClientIO } from 'socket.io-client';
import User from '../src/models/User.js';
import Conversation from '../src/models/Conversation.js';
import Message from '../src/models/Message.js';
import { initSocket } from '../src/sockets/index.js';
import conversationRoutes from '../src/routes/conversation.js';
import messageRoutes from '../src/routes/message.js';
import cookieParser from 'cookie-parser';

const TEST_PORT = 5057;
const app = express();
app.use(express.json());
app.use(cookieParser());

// Mock cookie authentication middleware for test Express routes
app.use((req, res, next) => {
  const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = { _id: decoded.userId };
    } catch {}
  }
  next();
});

app.use('/api/conversations', conversationRoutes);
app.use('/api/messages', messageRoutes);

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

async function runGroupChatTestSuite() {
  console.log('🧪 Starting Full Group Management & Live Chat Verification Suite...\n');

  // 1. Connect MongoDB
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pulse';
  await mongoose.connect(mongoUri);
  console.log('✅ Connected to MongoDB');

  // 2. Start Socket server
  initSocket(server);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`✅ Test server listening on http://localhost:${TEST_PORT}\n`);

  // 3. Find demo users: Alex, Maya, Liam, Sofia
  const userAlex = await User.findOne({ email: 'alex@pulse.dev' });
  const userMaya = await User.findOne({ email: 'maya@pulse.dev' });
  const userLiam = await User.findOne({ email: 'liam@pulse.dev' });
  const userSofia = await User.findOne({ email: 'sofia@pulse.dev' });

  if (!userAlex || !userMaya || !userLiam || !userSofia) {
    throw new Error('Required demo users not found. Run seed script first.');
  }

  const alexId = userAlex._id.toString();
  const mayaId = userMaya._id.toString();
  const liamId = userLiam._id.toString();
  const sofiaId = userSofia._id.toString();

  const alexToken = jwt.sign({ userId: alexId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const mayaToken = jwt.sign({ userId: mayaId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const liamToken = jwt.sign({ userId: liamId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const sofiaToken = jwt.sign({ userId: sofiaId }, process.env.JWT_SECRET, { expiresIn: '1h' });

  const clientUrl = `http://localhost:${TEST_PORT}`;

  const createClient = (token) => {
    return ClientIO(clientUrl, {
      extraHeaders: { Cookie: `token=${token}` },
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
    // ── STEP 1: Connect Alex, Maya, Liam ─────────────────────────────────────
    console.log('🔹 Step 1: Connecting Sockets for Alex, Maya, Liam');
    const alexSocket = createClient(alexToken);
    const mayaSocket = createClient(mayaToken);
    const liamSocket = createClient(liamToken);

    alexSocket.connect();
    mayaSocket.connect();
    liamSocket.connect();

    await Promise.all([
      waitFor(alexSocket, 'connect'),
      waitFor(mayaSocket, 'connect'),
      waitFor(liamSocket, 'connect'),
    ]);
    assert(true, 'Alex, Maya, and Liam sockets connected');

    // ── STEP 2: Alex creates a group "Pulse Architects" with Maya and Liam ────
    console.log('\n🔹 Step 2: Alex creates group "Pulse Architects" via API');
    const mayaReceivedNewConvPromise = waitFor(mayaSocket, 'conversation:new');
    const liamReceivedNewConvPromise = waitFor(liamSocket, 'conversation:new');

    const createGroupRes = await fetch(`http://localhost:${TEST_PORT}/api/conversations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `token=${alexToken}`,
      },
      body: JSON.stringify({
        isGroup: true,
        name: 'Pulse Architects',
        memberIds: [mayaId, liamId],
      }),
    });

    const createGroupData = await createGroupRes.json();
    assert(createGroupRes.status === 201 && createGroupData.success, 'Group created with status 201');
    assert(createGroupData.conversation.groupName === 'Pulse Architects', 'Group name is "Pulse Architects"');
    assert(createGroupData.conversation.admin._id === alexId, 'Alex is group admin');

    const groupId = createGroupData.conversation._id;

    // Verify Maya and Liam received live socket notification
    const mayaNewConv = await mayaReceivedNewConvPromise;
    const liamNewConv = await liamReceivedNewConvPromise;

    assert(
      mayaNewConv && mayaNewConv._id === groupId,
      'Maya received live conversation:new event for the group'
    );
    assert(
      liamNewConv && liamNewConv._id === groupId,
      'Liam received live conversation:new event for the group'
    );

    // ── STEP 3: Maya sends a message to the group ────────────────────────────
    console.log('\n🔹 Step 3: Maya sends a message to the group');
    let alexReceivedMsg = null;
    let liamReceivedMsg = null;

    alexSocket.on('message:new', (msg) => {
      if (msg.conversationId === groupId) alexReceivedMsg = msg;
    });
    liamSocket.on('message:new', (msg) => {
      if (msg.conversationId === groupId) liamReceivedMsg = msg;
    });

    const groupMessageText = `Welcome to Pulse Architects, team! ${Date.now()}`;
    let mayaAck = null;

    mayaSocket.emit(
      'message:send',
      {
        conversationId: groupId,
        text: groupMessageText,
        type: 'text',
      },
      (ack) => {
        mayaAck = ack;
      }
    );

    await delay(350);

    assert(mayaAck?.success && mayaAck?.message?._id, 'Maya message confirmed with ack');
    assert(alexReceivedMsg?.text === groupMessageText, 'Alex received Maya group message live');
    assert(liamReceivedMsg?.text === groupMessageText, 'Liam received Maya group message live');

    // ── STEP 4: Admin adds Sofia to the group ────────────────────────────────
    console.log('\n🔹 Step 4: Admin (Alex) adds Sofia to the group');
    const sofiaSocket = createClient(sofiaToken);
    sofiaSocket.connect();
    await waitFor(sofiaSocket, 'connect');

    const sofiaNewConvPromise = waitFor(sofiaSocket, 'conversation:new');
    const mayaGroupUpdatedPromise = waitFor(mayaSocket, 'group:updated');

    const addMemberRes = await fetch(
      `http://localhost:${TEST_PORT}/api/conversations/${groupId}/add-members`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `token=${alexToken}`,
        },
        body: JSON.stringify({ userId: sofiaId }),
      }
    );

    const addMemberData = await addMemberRes.json();
    assert(addMemberRes.status === 200 && addMemberData.success, 'Sofia added to group by Admin');

    const sofiaNewConv = await sofiaNewConvPromise;
    const mayaGroupUpdated = await mayaGroupUpdatedPromise;

    assert(sofiaNewConv && sofiaNewConv._id === groupId, 'Sofia received live conversation:new');
    assert(
      mayaGroupUpdated.participants.some((p) => (p._id || p) === sofiaId),
      'Maya received group:updated showing Sofia in participants'
    );

    // ── STEP 5: Non-admin trying to add member is blocked (403 Forbidden) ────
    console.log('\n🔹 Step 5: Non-admin (Maya) attempting to add member is rejected (403)');
    const unauthorizedAddRes = await fetch(
      `http://localhost:${TEST_PORT}/api/conversations/${groupId}/add-members`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `token=${mayaToken}`,
        },
        body: JSON.stringify({ userId: sofiaId }),
      }
    );
    assert(unauthorizedAddRes.status === 403, 'Non-admin rejected with 403 Forbidden');

    // ── STEP 6: Delete message for everyone ──────────────────────────────────
    console.log('\n🔹 Step 6: Delete message for everyone');
    const msgToDeleteId = mayaAck.message._id;

    let liamReceivedDeleteNotification = null;
    liamSocket.on('message:deleted', (data) => {
      if (data.messageId === msgToDeleteId) liamReceivedDeleteNotification = data;
    });

    const deleteRes = await fetch(
      `http://localhost:${TEST_PORT}/api/messages/${msgToDeleteId}?mode=everyone`,
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `token=${mayaToken}`,
        },
      }
    );

    const deleteData = await deleteRes.json();
    assert(deleteRes.status === 200 && deleteData.success, 'Message deleted for everyone');

    await delay(300);

    assert(
      liamReceivedDeleteNotification !== null && liamReceivedDeleteNotification.deletedForEveryone,
      'Liam received real-time message:deleted notification'
    );

    // ── STEP 7: Member leaves the group ──────────────────────────────────────
    console.log('\n🔹 Step 7: Maya leaves the group');
    const alexGroupUpdatedAfterLeavePromise = waitFor(alexSocket, 'group:updated');
    const mayaMemberRemovedPromise = waitFor(mayaSocket, 'group:member_removed');

    const leaveRes = await fetch(`http://localhost:${TEST_PORT}/api/conversations/${groupId}/leave`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `token=${mayaToken}`,
      },
    });

    const leaveData = await leaveRes.json();
    assert(leaveRes.status === 200 && leaveData.success, 'Maya left group successfully');

    const alexUpdatedGroup = await alexGroupUpdatedAfterLeavePromise;
    const mayaRemovedNotification = await mayaMemberRemovedPromise;

    assert(
      !alexUpdatedGroup.participants.some((p) => (p._id || p) === mayaId),
      'Remaining group members updated with Maya removed'
    );
    assert(
      mayaRemovedNotification && mayaRemovedNotification.conversationId === groupId,
      'Maya received group:member_removed notification to clean up UI'
    );

    alexSocket.disconnect();
    mayaSocket.disconnect();
    liamSocket.disconnect();
    sofiaSocket.disconnect();
  } finally {
    server.close();
    await mongoose.disconnect();
  }

  console.log(`\n========================================`);
  console.log(`Group Chat & Real-time Test Suite Results:`);
  console.log(`  Passed: ${passes}`);
  console.log(`  Failed: ${failures}`);
  console.log(`========================================\n`);

  if (failures > 0) {
    process.exit(1);
  }
}

runGroupChatTestSuite().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
