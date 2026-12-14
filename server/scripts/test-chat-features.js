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

const TEST_PORT = 5056;
const app = express();
const server = http.createServer(app);

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runChatFeaturesTest() {
  console.log('🧪 Starting Two-User Real-time Chat, Ticks & Presence Test Suite...\n');

  // 1. Connect MongoDB
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pulse';
  await mongoose.connect(mongoUri);
  console.log('✅ Connected to MongoDB');

  // 2. Start Socket.io Test Server
  initSocket(server);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`✅ Test server listening on http://localhost:${TEST_PORT}\n`);

  // 3. Find Users: Alex and Maya
  const userAlex = await User.findOne({ email: 'alex@pulse.dev' });
  const userMaya = await User.findOne({ email: 'maya@pulse.dev' });

  if (!userAlex || !userMaya) {
    throw new Error('Alex or Maya not found in DB. Run seed script first.');
  }

  const alexId = userAlex._id.toString();
  const mayaId = userMaya._id.toString();

  // Find or create conversation between them
  let conv = await Conversation.findOne({
    isGroup: false,
    participants: { $all: [alexId, mayaId], $size: 2 },
  });

  if (!conv) {
    conv = await Conversation.create({
      participants: [alexId, mayaId],
      isGroup: false,
    });
  }
  const conversationId = conv._id.toString();

  // Tokens
  const alexToken = jwt.sign({ userId: alexId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const mayaToken = jwt.sign({ userId: mayaId }, process.env.JWT_SECRET, { expiresIn: '1h' });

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
    // ── STEP 1: Connect Alex & Maya (Online Presence) ─────────────────────────
    console.log('🔹 Step 1: Connecting Alex & Maya (Presence verification)');
    const alexSocket = createClient(alexToken);
    const mayaSocket = createClient(mayaToken);

    let alexReceivedMayaOnline = false;
    let mayaReceivedOnlineList = null;

    alexSocket.on('presence:online', (data) => {
      if ((data.userId || data) === mayaId) {
        alexReceivedMayaOnline = true;
      }
    });

    mayaSocket.on('presence:list', (list) => {
      mayaReceivedOnlineList = list;
    });

    alexSocket.connect();
    await delay(200);

    mayaSocket.connect();
    await delay(300);

    assert(
      mayaReceivedOnlineList && mayaReceivedOnlineList.includes(alexId),
      'Maya receives presence:list containing Alex'
    );
    assert(
      alexReceivedMayaOnline,
      'Alex receives presence:online broadcast when Maya connects'
    );

    // ── STEP 2: Real-time Typing Indicators ──────────────────────────────────
    console.log('\n🔹 Step 2: Testing typing indicators (typing:start and typing:stop)');
    let mayaReceivedTypingStart = null;
    let mayaReceivedTypingStop = null;

    mayaSocket.on('typing:start', (data) => {
      if (data.conversationId === conversationId && data.userId === alexId) {
        mayaReceivedTypingStart = data;
      }
    });

    mayaSocket.on('typing:stop', (data) => {
      if (data.conversationId === conversationId && data.userId === alexId) {
        mayaReceivedTypingStop = data;
      }
    });

    // Alex starts typing
    alexSocket.emit('typing:start', { conversationId });
    await delay(250);

    assert(
      mayaReceivedTypingStart !== null,
      'Maya receives typing:start event with conversationId and Alex identity'
    );

    // Alex stops typing
    alexSocket.emit('typing:stop', { conversationId });
    await delay(250);

    assert(
      mayaReceivedTypingStop !== null,
      'Maya receives typing:stop event for Alex'
    );

    // ── STEP 3: Instant Message & WhatsApp Ticks (Sending -> Sent) ───────────
    console.log('\n🔹 Step 3: Alex sends instant message (Single Tick: "sent")');
    const testText = `Hello Maya, testing Pulse WhatsApp ticks at ${Date.now()}`;
    let alexMessageAck = null;
    let mayaReceivedNewMessage = null;

    mayaSocket.on('message:new', (msg) => {
      if (msg.text === testText) {
        mayaReceivedNewMessage = msg;
      }
    });

    // Alex emits message:send with ack callback (simulating optimistic sending replacement)
    alexSocket.emit(
      'message:send',
      {
        conversationId,
        text: testText,
        type: 'text',
      },
      (ack) => {
        alexMessageAck = ack;
      }
    );

    await delay(350);

    assert(
      alexMessageAck && alexMessageAck.success && alexMessageAck.message?._id,
      'Server acknowledges Alex with saved message (transitions "sending" -> "sent")'
    );
    assert(
      alexMessageAck?.message?.status === 'sent',
      'Initial saved message status is "sent" (Single Tick ✓)'
    );
    assert(
      mayaReceivedNewMessage !== null,
      'Maya receives instant message:new in real time'
    );

    const messageId = alexMessageAck.message._id;

    // ── STEP 4: Delivery Acknowledgment (Double Grey Tick: "delivered") ───────
    console.log('\n🔹 Step 4: Delivery receipt acknowledgment (Double Grey Ticks ✓✓)');
    let alexReceivedDeliveredEvent = null;

    alexSocket.on('message:delivered', (data) => {
      if (data.messageId === messageId) {
        alexReceivedDeliveredEvent = data;
      }
    });

    // Maya emits message:delivered back to sender upon receiving
    mayaSocket.emit('message:delivered', { messageId });
    await delay(300);

    assert(
      alexReceivedDeliveredEvent !== null,
      'Alex receives message:delivered event for sent message'
    );
    assert(
      alexReceivedDeliveredEvent?.status === 'delivered',
      'Message status updated to "delivered" (Double Grey Ticks ✓✓)'
    );

    // ── STEP 5: Read Acknowledgment (Double Blue Tick: "read") ────────────────
    console.log('\n🔹 Step 5: Read receipt acknowledgment (Double Blue Ticks ✓✓ in blue)');
    let alexReceivedReadEvent = null;

    alexSocket.on('message:read', (data) => {
      if (data.messageId === messageId) {
        alexReceivedReadEvent = data;
      }
    });

    // Maya views / reads the message
    mayaSocket.emit('message:read', { messageId });
    await delay(300);

    assert(
      alexReceivedReadEvent !== null,
      'Alex receives message:read event when Maya reads the message'
    );
    assert(
      alexReceivedReadEvent?.status === 'read',
      'Message status updated to "read" (Double Blue Ticks ✓✓)'
    );

    const dbMessage = await Message.findById(messageId);
    assert(
      dbMessage.status === 'read' && dbMessage.readBy.some((id) => id.toString() === mayaId),
      'Database verifies message status is "read" and mayaId is in readBy array'
    );

    // ── STEP 6: Offline Presence Transition ──────────────────────────────────
    console.log('\n🔹 Step 6: Maya disconnects (presence:offline)');
    let alexReceivedMayaOffline = null;

    alexSocket.on('presence:offline', (data) => {
      if ((data.userId || data) === mayaId) {
        alexReceivedMayaOffline = data;
      }
    });

    mayaSocket.disconnect();
    await delay(350);

    assert(
      alexReceivedMayaOffline !== null,
      'Alex receives presence:offline event when Maya disconnects'
    );
    assert(
      alexReceivedMayaOffline?.lastSeen !== undefined,
      'presence:offline payload includes lastSeen timestamp'
    );

    alexSocket.disconnect();
    await delay(200);

  } finally {
    server.close();
    await mongoose.disconnect();
  }

  console.log(`\n========================================`);
  console.log(`Two-User Chat & Presence Test Results:`);
  console.log(`  Passed: ${passes}`);
  console.log(`  Failed: ${failures}`);
  console.log(`========================================\n`);

  if (failures > 0) {
    process.exit(1);
  }
}

runChatFeaturesTest().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
