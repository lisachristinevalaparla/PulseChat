import dotenv from 'dotenv';
dotenv.config({ path: new URL('../.env', import.meta.url) });
import http from 'http';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { io as ClientIO } from 'socket.io-client';
import User from '../src/models/User.js';
import Conversation from '../src/models/Conversation.js';
import Message from '../src/models/Message.js';
import uploadRouter from '../src/routes/upload.js';
import messageRouter from '../src/routes/message.js';
import conversationRouter from '../src/routes/conversation.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { initSocket } from '../src/sockets/index.js';

const TEST_PORT = 5068;
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: true, credentials: true }));

// Mount routes under test
app.use('/api/upload', uploadRouter);
app.use('/api/messages', messageRouter);
app.use('/api/conversations', conversationRouter);
app.use(errorHandler);

const server = http.createServer(app);

const waitFor = (emitter, event, timeout = 5000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for event: ${event}`)), timeout);
    emitter.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });

async function runUploadTestSuite() {
  console.log('🧪 Starting Cloudinary Upload & Media Messages Test Suite...\n');

  // 1. Connect MongoDB
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pulse';
  await mongoose.connect(mongoUri);
  console.log('✅ Connected to MongoDB');

  // 2. Initialise Socket.io on server
  initSocket(server);
  console.log('⚡ Socket.io initialised');

  // 3. Start server
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`✅ Test server running on http://localhost:${TEST_PORT}\n`);

  const baseUrl = `http://localhost:${TEST_PORT}/api`;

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

  // ── TEST 0: Verify .env.example contains Cloudinary keys ───────────────────
  console.log('--- Test 0: Verify Cloudinary credentials in .env.example ---');
  {
    const envExamplePath = path.resolve(process.cwd(), 'server/.env.example');
    const envExampleContent = fs.readFileSync(envExamplePath, 'utf8');
    assert(envExampleContent.includes('CLOUDINARY_CLOUD_NAME='), '.env.example has CLOUDINARY_CLOUD_NAME');
    assert(envExampleContent.includes('CLOUDINARY_API_KEY='), '.env.example has CLOUDINARY_API_KEY');
    assert(envExampleContent.includes('CLOUDINARY_API_SECRET='), '.env.example has CLOUDINARY_API_SECRET');
  }

  // ── Find demo users ────────────────────────────────────────────────────────
  let testUser = await User.findOne({ email: 'alex@pulse.dev' });
  let recipientUser = await User.findOne({ email: 'maya@pulse.dev' });

  if (!testUser) {
    testUser = await User.create({
      name: 'Alex Rivera',
      username: 'alex_test',
      email: 'alex@pulse.dev',
      password: 'HashedPassword123!',
    });
  }

  if (!recipientUser) {
    recipientUser = await User.create({
      name: 'Maya Lin',
      username: 'maya_test',
      email: 'maya@pulse.dev',
      password: 'HashedPassword123!',
    });
  }

  const userId = testUser._id.toString();
  const recipientId = recipientUser._id.toString();

  const token = jwt.sign(
    { userId, tokenVersion: testUser.tokenVersion || 0 },
    process.env.JWT_SECRET || 'super_secret_jwt_key_at_least_32_characters_long_for_pulse_chat',
    { expiresIn: '1h' }
  );

  const recipientToken = jwt.sign(
    { userId: recipientId, tokenVersion: recipientUser.tokenVersion || 0 },
    process.env.JWT_SECRET || 'super_secret_jwt_key_at_least_32_characters_long_for_pulse_chat',
    { expiresIn: '1h' }
  );

  const authHeaders = {
    Cookie: `token=${token}`,
  };

  // Find or create test conversation
  let conv = await Conversation.findOne({
    isGroup: false,
    participants: { $all: [userId, recipientId], $size: 2 },
  });

  if (!conv) {
    conv = await Conversation.create({
      participants: [userId, recipientId],
      isGroup: false,
    });
  }
  const conversationId = conv._id.toString();

  // ── TEST 1: Reject unauthenticated upload ───────────────────────────────────
  console.log('\n--- Test 1: Upload without authentication ---');
  {
    const formData = new FormData();
    const blob = new Blob(['sample image data'], { type: 'image/png' });
    formData.append('file', blob, 'test.png');

    const res = await fetch(`${baseUrl}/upload`, {
      method: 'POST',
      body: formData,
    });
    assert(res.status === 401, 'Returns 401 Unauthorized when no cookie is sent');
  }

  // ── TEST 2: Upload valid images (PNG, JPG, WEBP, GIF) ──────────────────────
  console.log('\n--- Test 2: Upload valid images (PNG, JPG, WEBP, GIF) ---');
  let uploadedImageUrl = '';
  {
    const imageFiles = [
      { name: 'sunset.png', mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a] },
      { name: 'portrait.jpg', mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff, 0xe0] },
      { name: 'sticker.webp', mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46] },
      { name: 'animation.gif', mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38] },
    ];

    for (const img of imageFiles) {
      const formData = new FormData();
      const blob = new Blob([new Uint8Array(img.bytes)], { type: img.mime });
      formData.append('file', blob, img.name);

      const res = await fetch(`${baseUrl}/upload`, {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });
      const data = await res.json();

      assert(res.status === 200, `Returns 200 OK for valid image (${img.name})`);
      assert(data.success === true, 'Response contains success: true');
      assert(Boolean(data.url), `Returns valid media URL: ${data.url?.substring(0, 30)}...`);
      assert(data.type === 'image', `Returns type === "image"`);
      assert(data.name === img.name, `Returns name === "${img.name}"`);
      assert(typeof data.size === 'number' && data.size > 0, `Returns numeric size`);

      if (img.name === 'sunset.png') {
        uploadedImageUrl = data.url;
      }
    }
  }

  // ── TEST 3: Upload valid documents (PDF, DOCX, XLSX, TXT, ZIP) ──────────────
  console.log('\n--- Test 3: Upload valid common documents (PDF, DOCX, XLSX, TXT, ZIP) ---');
  let uploadedPdfUrl = '';
  let uploadedZipUrl = '';
  {
    const docFiles = [
      { name: 'report.pdf', mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
      { name: 'specs.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bytes: [0x50, 0x4b, 0x03, 0x04] },
      { name: 'sheet.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: [0x50, 0x4b, 0x03, 0x04] },
      { name: 'notes.txt', mime: 'text/plain', bytes: [0x48, 0x65, 0x6c, 0x6c, 0x6f] },
      { name: 'archive.zip', mime: 'application/zip', bytes: [0x50, 0x4b, 0x03, 0x04] },
    ];

    for (const doc of docFiles) {
      const formData = new FormData();
      const blob = new Blob([new Uint8Array(doc.bytes)], { type: doc.mime });
      formData.append('file', blob, doc.name);

      const res = await fetch(`${baseUrl}/upload`, {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });
      const data = await res.json();

      assert(res.status === 200, `Returns 200 OK for valid document (${doc.name})`);
      assert(data.success === true, 'Response contains success: true');
      assert(Boolean(data.url), `Returns valid document URL: ${data.url?.substring(0, 30)}...`);
      assert(data.type === 'file', `Returns type === "file"`);
      assert(data.name === doc.name, `Returns name === "${doc.name}"`);
      assert(typeof data.size === 'number' && data.size > 0, `Returns numeric size`);

      if (doc.name === 'report.pdf') uploadedPdfUrl = data.url;
      if (doc.name === 'archive.zip') uploadedZipUrl = data.url;
    }
  }

  // ── TEST 4: Reject unsupported file types (.exe, .sh, .html) ───────────────
  console.log('\n--- Test 4: Reject unsupported file types (.exe, .sh, .html) ---');
  {
    const disallowedFiles = [
      { name: 'dangerous.exe', mime: 'application/x-msdownload' },
      { name: 'script.sh', mime: 'application/x-sh' },
      { name: 'page.html', mime: 'text/html' },
    ];

    for (const f of disallowedFiles) {
      const formData = new FormData();
      const blob = new Blob([new Uint8Array([0x00, 0x01])], { type: f.mime });
      formData.append('file', blob, f.name);

      const res = await fetch(`${baseUrl}/upload`, {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });
      const data = await res.json();

      assert(res.status === 400, `Returns 400 Bad Request for unsupported file (${f.name})`);
      assert(data.success === false, 'Response contains success: false');
      assert(data.message.includes('Unsupported file type'), `Error message indicates unsupported type`);
    }
  }

  // ── TEST 5: Reject file exceeding 10MB limit ─────────────────────────────────
  console.log('\n--- Test 5: Reject file larger than 10MB limit ---');
  {
    const formData = new FormData();
    const largeBuffer = new Uint8Array(10.5 * 1024 * 1024);
    const blob = new Blob([largeBuffer], { type: 'image/png' });
    formData.append('file', blob, 'huge_image.png');

    const res = await fetch(`${baseUrl}/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: formData,
    });
    const data = await res.json();

    assert(res.status === 400, 'Returns 400 Bad Request when file exceeds 10MB');
    assert(data.success === false, 'Response contains success: false');
    assert(data.message.includes('10MB limit'), `Error message states 10MB limit exceeded: ${data.message}`);
  }

  // ── TEST 6: Create message with image attachment via REST ───────────────────
  console.log('\n--- Test 6: Create message with image attachment via POST /api/messages ---');
  let imageMessageId = '';
  {
    const payload = {
      conversationId,
      text: 'Check out this awesome photo!',
      type: 'image',
      mediaUrl: uploadedImageUrl,
      fileName: 'sunset.png',
      fileSize: 10240,
    };

    const res = await fetch(`${baseUrl}/messages`, {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    assert(res.status === 201, 'Returns 201 Created for image message');
    assert(data.success === true, 'Response contains success: true');
    assert(data.message.type === 'image', `Message saved with type === "image" (got: ${data.message.type})`);
    assert(data.message.mediaUrl === uploadedImageUrl, 'Message saved with correct mediaUrl');
    assert(data.message.fileName === 'sunset.png', 'Message saved with correct fileName');
    assert(data.message.fileSize === 10240, 'Message saved with correct fileSize');
    imageMessageId = data.message._id;
  }

  // ── TEST 7: Create message with document attachment via REST ────────────────
  console.log('\n--- Test 7: Create message with document attachment via POST /api/messages ---');
  let docMessageId = '';
  {
    const payload = {
      conversationId,
      text: 'Here is the quarterly project report PDF',
      type: 'file',
      mediaUrl: uploadedPdfUrl,
      fileName: 'report.pdf',
      fileSize: 245000,
    };

    const res = await fetch(`${baseUrl}/messages`, {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    assert(res.status === 201, 'Returns 201 Created for file message');
    assert(data.success === true, 'Response contains success: true');
    assert(data.message.type === 'file', `Message saved with type === "file" (got: ${data.message.type})`);
    assert(data.message.mediaUrl === uploadedPdfUrl, 'Message saved with correct mediaUrl');
    assert(data.message.fileName === 'report.pdf', 'Message saved with correct fileName');
    assert(data.message.fileSize === 245000, 'Message saved with correct fileSize');
    docMessageId = data.message._id;
  }

  // ── TEST 8: Query conversation messages and verify media fields ─────────────
  console.log('\n--- Test 8: Fetch conversation messages via GET /api/messages/:conversationId ---');
  {
    const res = await fetch(`${baseUrl}/messages/${conversationId}?limit=10`, {
      method: 'GET',
      headers: authHeaders,
    });
    const data = await res.json();

    assert(res.status === 200, 'Returns 200 OK for messages retrieval');
    assert(Array.isArray(data.messages), 'Returns messages array');

    const retrievedImgMsg = data.messages.find((m) => m._id === imageMessageId);
    assert(Boolean(retrievedImgMsg), 'Image message retrieved in conversation timeline');
    assert(retrievedImgMsg.type === 'image', 'Retrieved message has type "image"');
    assert(retrievedImgMsg.fileName === 'sunset.png', 'Retrieved message has correct fileName');
    assert(retrievedImgMsg.fileSize === 10240, 'Retrieved message has correct fileSize');

    const retrievedDocMsg = data.messages.find((m) => m._id === docMessageId);
    assert(Boolean(retrievedDocMsg), 'Document message retrieved in conversation timeline');
    assert(retrievedDocMsg.type === 'file', 'Retrieved message has type "file"');
    assert(retrievedDocMsg.fileName === 'report.pdf', 'Retrieved message has correct fileName');
    assert(retrievedDocMsg.fileSize === 245000, 'Retrieved message has correct fileSize');
  }

  // ── TEST 9: Live real-time socket delivery of Image & File messages ────────
  console.log('\n--- Test 9: Real-time socket delivery of image and file messages ---');
  {
    // Connect Alice (testUser) and Bob (recipientUser) via socket.io-client
    const aliceSocket = ClientIO(`http://localhost:${TEST_PORT}`, {
      auth: { token },
      transports: ['websocket'],
    });

    const bobSocket = ClientIO(`http://localhost:${TEST_PORT}`, {
      auth: { token: recipientToken },
      transports: ['websocket'],
    });

    await Promise.all([
      waitFor(aliceSocket, 'connect'),
      waitFor(bobSocket, 'connect'),
    ]);
    assert(true, 'Both Alice and Bob connected to Socket.io');

    // Scenario A: Alice sends image over socket -> Bob receives message:new live
    const imagePayload = {
      conversationId,
      text: 'Live image over socket',
      type: 'image',
      mediaUrl: uploadedImageUrl,
      fileName: 'live_sunset.png',
      fileSize: 45000,
    };

    const bobImagePromise = waitFor(bobSocket, 'message:new');
    console.log('Emitting message:send from Alice for conv:', conversationId);
    aliceSocket.emit('message:send', imagePayload, (ack) => {
      console.log('Alice ack received:', ack);
    });
    const receivedImageMsg = await bobImagePromise;

    assert(receivedImageMsg.type === 'image', 'Bob received real-time socket message of type "image"');
    assert(receivedImageMsg.mediaUrl === uploadedImageUrl, 'Bob received real-time socket message with mediaUrl');
    assert(receivedImageMsg.fileName === 'live_sunset.png', 'Bob received real-time socket message with fileName');
    assert(receivedImageMsg.fileSize === 45000, 'Bob received real-time socket message with fileSize');

    // Scenario B: Alice sends zip file over socket -> Bob receives message:new live
    const filePayload = {
      conversationId,
      text: 'Live zip archive over socket',
      type: 'file',
      mediaUrl: uploadedZipUrl,
      fileName: 'live_archive.zip',
      fileSize: 128000,
    };

    const bobFilePromise = waitFor(bobSocket, 'message:new');
    aliceSocket.emit('message:send', filePayload);
    const receivedFileMsg = await bobFilePromise;

    assert(receivedFileMsg.type === 'file', 'Bob received real-time socket message of type "file"');
    assert(receivedFileMsg.mediaUrl === uploadedZipUrl, 'Bob received real-time socket message with mediaUrl');
    assert(receivedFileMsg.fileName === 'live_archive.zip', 'Bob received real-time socket message with fileName');
    assert(receivedFileMsg.fileSize === 128000, 'Bob received real-time socket message with fileSize');

    aliceSocket.disconnect();
    bobSocket.disconnect();
  }

  console.log(`\n🎉 All ${passed}/${total} Cloudinary & Media Message tests PASSED!`);

  // Cleanup
  await server.close();
  await mongoose.disconnect();
  process.exit(0);
}

runUploadTestSuite().catch((err) => {
  console.error('❌ Test suite failed:', err);
  server.close();
  mongoose.disconnect();
  process.exit(1);
});
