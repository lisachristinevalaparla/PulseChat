import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../src/models/User.js';
import Conversation from '../src/models/Conversation.js';
import Message from '../src/models/Message.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pulse';

async function seedDatabase() {
  console.log('Connecting to MongoDB at:', MONGO_URI);
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB.\n');

  // 1. Clean existing collections
  console.log('Clearing old collections...');
  await User.deleteMany({});
  await Conversation.deleteMany({});
  await Message.deleteMany({});
  console.log('Collections cleared.\n');

  // 2. Hash default password
  const rawPassword = 'Demo@1234';
  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(rawPassword, salt);

  // 3. Create 5 Demo Users
  console.log('Seeding 5 demo users (Password: Demo@1234)...');
  const demoUsersData = [
    {
      name: 'Alex Rivera',
      email: 'alex@pulse.dev',
      username: 'alexrivera',
      passwordHash,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      about: 'Lead Full-Stack Architect @ Pulse ⚡',
      isOnline: true,
      lastSeen: new Date(),
    },
    {
      name: 'Maya Chen',
      email: 'maya@pulse.dev',
      username: 'mayachen',
      passwordHash,
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150',
      about: 'Designing fluid motion, glassmorphism & 3D systems ✨',
      isOnline: true,
      lastSeen: new Date(),
    },
    {
      name: 'Liam Patel',
      email: 'liam@pulse.dev',
      username: 'liampatel',
      passwordHash,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      about: 'Distributed systems & high-throughput Socket.io 🚀',
      isOnline: false,
      lastSeen: new Date(Date.now() - 25 * 60 * 1000), // 25 mins ago
    },
    {
      name: 'Sofia Rossi',
      email: 'sofia@pulse.dev',
      username: 'sofiarossi',
      passwordHash,
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
      about: 'Frontend craftsman & dark mode enthusiast 🌙',
      isOnline: false,
      lastSeen: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
    },
    {
      name: 'Marcus Vance',
      email: 'marcus@pulse.dev',
      username: 'marcusvance',
      passwordHash,
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      about: 'Securing web sockets, JWTs & zero-trust auth 🛡️',
      isOnline: true,
      lastSeen: new Date(),
    },
  ];

  const createdUsers = await User.create(demoUsersData);
  const [alex, maya, liam, sofia, marcus] = createdUsers;
  console.log(`Created ${createdUsers.length} users successfully.\n`);

  const now = Date.now();
  const minute = 60 * 1000;
  const hour = 60 * minute;

  // ── Conversation 1: 1-to-1 between Alex and Maya ──────────────────────────
  console.log('Seeding Conversation 1: Alex Rivera & Maya Chen (1-to-1)...');
  const conv1 = await Conversation.create({
    participants: [alex._id, maya._id],
    isGroup: false,
  });

  const conv1Dialogue = [
    { sender: alex, text: 'Hey Maya! Have you reviewed the new dark mode palette?' },
    { sender: maya, text: 'Hey Alex! Yes, the deep midnight navy (#0f0f1a) feels so premium.' },
    { sender: alex, text: 'Agreed. Glassmorphism blur on the sidebar really sets it apart from standard apps.' },
    { sender: maya, text: 'I also tuned the backdrop-blur to xl with 4% opacity white borders.' },
    { sender: alex, text: 'Nice touch. Are the Framer Motion transitions smooth on 60fps mobile screens?' },
    { sender: maya, text: 'Silky smooth! Tested with slide-in animations on active conversation change.' },
    { sender: alex, text: 'What about the 3D canvas for the hero section?' },
    { sender: maya, text: 'React Three Fiber and drei are already wired in. The floating badge looks sick.' },
    { sender: alex, text: 'Awesome. Did you push the latest responsive breakpoints?' },
    { sender: maya, text: 'Yes, mobile single-column navigation is 100% responsive now.' },
    { sender: alex, text: 'Great. Let me test the new message bubbles layout.' },
    { sender: maya, text: 'Sent messages have the purple gradient (#6366f1 to #4f46e5).' },
    { sender: alex, text: 'And received bubbles keep that soft glass surface card.' },
    { sender: maya, text: 'Exactly! Read receipts double-check icon is also integrated.' },
    { sender: alex, text: 'We should verify typing indicators next.' },
    { sender: maya, text: 'Already on it, three bouncing dots using Tailwind keyframes.' },
    { sender: alex, text: 'Does it broadcast typing events over Socket.io?' },
    { sender: maya, text: 'Yes, debounced to 1500ms so we avoid flooding the socket channel.' },
    { sender: alex, text: 'Brilliant engineering Maya. Production-ready portfolio standard.' },
    { sender: maya, text: 'Thanks Alex! Let me know once you test the cursor pagination.' },
  ];

  const conv1Messages = [];
  for (let i = 0; i < conv1Dialogue.length; i++) {
    const item = conv1Dialogue[i];
    const timestamp = new Date(now - (conv1Dialogue.length - i) * 3 * minute);
    const isLastTwo = i >= conv1Dialogue.length - 2;

    const msg = await Message.create({
      conversationId: conv1._id,
      sender: item.sender._id,
      text: item.text,
      type: 'text',
      status: isLastTwo ? 'delivered' : 'read',
      readBy: isLastTwo ? [item.sender._id] : [alex._id, maya._id],
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    conv1Messages.push(msg);
  }

  conv1.lastMessage = conv1Messages[conv1Messages.length - 1]._id;
  conv1.updatedAt = conv1Messages[conv1Messages.length - 1].createdAt;
  await conv1.save();
  console.log(`- Created ${conv1Messages.length} messages for Conversation 1.\n`);

  // ── Conversation 2: 1-to-1 between Alex and Liam ──────────────────────────
  console.log('Seeding Conversation 2: Alex Rivera & Liam Patel (1-to-1)...');
  const conv2 = await Conversation.create({
    participants: [alex._id, liam._id],
    isGroup: false,
  });

  const conv2Dialogue = [
    { sender: liam, text: 'Alex, how is the MongoDB Atlas connection holding up?' },
    { sender: alex, text: 'Rock solid. The compound index on (conversationId, createdAt -1) is super fast.' },
    { sender: liam, text: 'Cursor pagination makes a massive difference compared to offset skip.' },
    { sender: alex, text: 'Exactly. Millions of messages with zero query degradation.' },
    { sender: liam, text: 'Did you implement the 60-minute rule for delete-for-everyone?' },
    { sender: alex, text: 'Yes! Sender only, within 60 minutes, masks text to "This message was deleted".' },
    { sender: liam, text: 'And delete-for-me appends the userId to the deletedFor array?' },
    { sender: alex, text: 'Correct, and the query filters deletedFor with $ne: req.user._id.' },
    { sender: liam, text: 'How are cookies handled cross-site for Vercel + Render?' },
    { sender: alex, text: 'SameSite=None with Secure=true in production, Lax in dev.' },
    { sender: liam, text: 'And trust proxy 1 is enabled in Express?' },
    { sender: alex, text: 'Yes, Render reverse proxy is fully handled.' },
    { sender: liam, text: 'What about rate limiting?' },
    { sender: alex, text: '100 requests per 15 minutes window across /api with express-rate-limit.' },
    { sender: liam, text: 'Helmet headers and CORS origin whitelisting?' },
    { sender: alex, text: 'Configured and verified against CLIENT_URL environment variable.' },
    { sender: liam, text: 'Awesome. What about the unread count calculation?' },
    { sender: alex, text: 'Single aggregation pipeline grouped by conversationId in one DB roundtrip.' },
    { sender: liam, text: 'That is clean architecture. Ready for high concurrency.' },
    { sender: alex, text: 'Check the latest commit when you get a chance Liam.' },
  ];

  const conv2Messages = [];
  for (let i = 0; i < conv2Dialogue.length; i++) {
    const item = conv2Dialogue[i];
    const timestamp = new Date(now - (conv2Dialogue.length - i) * 6 * minute);
    const isUnreadByAlex = item.sender === liam && i >= conv2Dialogue.length - 2;

    const msg = await Message.create({
      conversationId: conv2._id,
      sender: item.sender._id,
      text: item.text,
      type: 'text',
      status: isUnreadByAlex ? 'delivered' : 'read',
      readBy: isUnreadByAlex ? [liam._id] : [alex._id, liam._id],
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    conv2Messages.push(msg);
  }

  conv2.lastMessage = conv2Messages[conv2Messages.length - 1]._id;
  conv2.updatedAt = conv2Messages[conv2Messages.length - 1].createdAt;
  await conv2.save();
  console.log(`- Created ${conv2Messages.length} messages for Conversation 2.\n`);

  // ── Conversation 3: Group "Pulse Core Team" (All 5 Users) ─────────────────
  console.log('Seeding Conversation 3: Pulse Core Team (Group)...');
  const conv3 = await Conversation.create({
    participants: [alex._id, maya._id, liam._id, sofia._id, marcus._id],
    isGroup: true,
    groupName: 'Pulse Core Team',
    groupAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150',
    admin: alex._id,
  });

  const conv3Dialogue = [
    { sender: alex, text: 'Welcome team to the Pulse Core launch group! 🚀' },
    { sender: maya, text: 'Excited to be building this! The design system is in place.' },
    { sender: liam, text: 'Backend services and MongoDB cluster are ready for load.' },
    { sender: sofia, text: 'UI components look crisp. Tested responsiveness on iOS and Android viewports.' },
    { sender: marcus, text: 'Security review is passing: bcrypt 12 salt rounds, Zod schemas, JWT cookies.' },
    { sender: alex, text: 'What is our status on real-time presence indicators?' },
    { sender: liam, text: 'Socket.io heartbeat broadcasts online user IDs dynamically on connection.' },
    { sender: maya, text: 'Green pulse dot displays immediately on active contact avatars.' },
    { sender: sofia, text: 'Emoji picker and attachment modal are also prepared for Phase 4.' },
    { sender: marcus, text: 'Cloudinary upload presets and file size limits are configured.' },
    { sender: alex, text: 'Has everyone verified the local nodemon dev workflow?' },
    { sender: liam, text: 'Yes, concurrently starts both client and server from root.' },
    { sender: sofia, text: 'Hot reloading works seamlessly on Vite.' },
    { sender: maya, text: 'Tailwind JIT compiles in sub-100ms.' },
    { sender: marcus, text: 'Checked token expiration handling: clean logout and redirect to /login.' },
    { sender: alex, text: 'We have 20+ messages seeded in all channels for demo preview.' },
    { sender: maya, text: 'Portfolio reviewers are going to love this level of polish.' },
    { sender: liam, text: 'Agreed, code quality and modular architecture are spotless.' },
    { sender: sofia, text: 'Ready for final smoke test and deployment pipeline.' },
    { sender: alex, text: 'Let us run the full acceptance suite and ship it! ⚡' },
  ];

  const conv3Messages = [];
  for (let i = 0; i < conv3Dialogue.length; i++) {
    const item = conv3Dialogue[i];
    const timestamp = new Date(now - (conv3Dialogue.length - i) * 10 * minute);

    const msg = await Message.create({
      conversationId: conv3._id,
      sender: item.sender._id,
      text: item.text,
      type: 'text',
      status: 'read',
      readBy: [alex._id, maya._id, liam._id, sofia._id, marcus._id],
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    conv3Messages.push(msg);
  }

  conv3.lastMessage = conv3Messages[conv3Messages.length - 1]._id;
  conv3.updatedAt = conv3Messages[conv3Messages.length - 1].createdAt;
  await conv3.save();
  console.log(`- Created ${conv3Messages.length} messages for Conversation 3.\n`);

  // ── Conversation 4 & 5: Alex & Sofia, Alex & Marcus ──────────────────────
  const conv4 = await Conversation.create({
    participants: [alex._id, sofia._id],
    isGroup: false,
  });
  const conv5 = await Conversation.create({
    participants: [alex._id, marcus._id],
    isGroup: false,
  });

  // ── 30-Day Realistic Message History (for Dashboard Analytics) ────────────
  console.log('Seeding 30 days of realistic message history across demo users...');
  const dayMs = 24 * 60 * 60 * 1000;
  const sampleSnippets = [
    'Pushed the latest branch, let me know how it looks!',
    'Can we sync on the API response schema?',
    'Just reviewed the PR — super clean implementation.',
    'Testing the WebSocket reconnect flow right now.',
    'Check out this UI screenshot I just captured.',
    'Performance looks solid under load.',
    'Updated the aggregation pipeline indexes.',
    'Let us ship this build after lunch.',
    'Loving the new glassmorphism cards!',
    'Everything is passing in CI.',
  ];
  const sampleImages = [
    'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600',
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=600',
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=600',
  ];

  const convPairs = [
    { conv: conv1, users: [alex, maya] },
    { conv: conv2, users: [alex, liam] },
    { conv: conv3, users: [alex, maya, liam, sofia, marcus] },
    { conv: conv4, users: [alex, sofia] },
    { conv: conv5, users: [alex, marcus] },
  ];

  const historicalDocs = [];
  for (let daysAgo = 29; daysAgo >= 1; daysAgo--) {
    const baseDay = new Date(now - daysAgo * dayMs);
    // Deterministic-ish varied count per day (4 to 12 messages)
    const dailyCount = 4 + ((daysAgo * 7) % 9);

    for (let m = 0; m < dailyCount; m++) {
      const target = convPairs[(daysAgo + m) % convPairs.length];
      const sender = m % 2 === 0 ? alex : target.users[(m + daysAgo) % target.users.length];
      const msgDate = new Date(baseDay);
      const hourOfDay = (9 + ((daysAgo * 3 + m * 2) % 14)) % 24;
      msgDate.setUTCHours(hourOfDay, (m * 11) % 60, (daysAgo * 7) % 60, 0);

      const isImage = m === 2 && daysAgo % 3 === 0;
      const isFile = m === 4 && daysAgo % 5 === 0;

      historicalDocs.push({
        conversationId: target.conv._id,
        sender: sender._id,
        text: isImage
          ? 'Shared an image'
          : isFile
          ? 'Architecture_notes.pdf'
          : sampleSnippets[(daysAgo + m) % sampleSnippets.length],
        type: isImage ? 'image' : isFile ? 'file' : 'text',
        mediaUrl: isImage
          ? sampleImages[daysAgo % sampleImages.length]
          : isFile
          ? 'https://example.com/Architecture_notes.pdf'
          : '',
        fileName: isFile ? 'Architecture_notes.pdf' : isImage ? 'preview.jpg' : '',
        fileSize: isFile ? 245760 : isImage ? 184320 : 0,
        status: 'read',
        readBy: target.users.map((u) => u._id),
        createdAt: msgDate,
        updatedAt: msgDate,
      });
    }
  }

  const insertedHistory = await Message.insertMany(historicalDocs);

  // Set lastMessage for conv4 and conv5 if they don't have one
  const lastConv4 = insertedHistory.filter((m) => m.conversationId.equals(conv4._id)).pop();
  if (lastConv4) {
    conv4.lastMessage = lastConv4._id;
    conv4.updatedAt = lastConv4.createdAt;
    await conv4.save();
  }
  const lastConv5 = insertedHistory.filter((m) => m.conversationId.equals(conv5._id)).pop();
  if (lastConv5) {
    conv5.lastMessage = lastConv5._id;
    conv5.updatedAt = lastConv5.createdAt;
    await conv5.save();
  }

  console.log(`- Created ${insertedHistory.length} historical messages across 30 days.\n`);

  console.log('========================================================');
  console.log('✅ DATABASE SEEDING COMPLETED SUCCESSFULLY!');
  console.log('========================================================');
  console.log(`- Users: 5 (Alex, Maya, Liam, Sofia, Marcus)`);
  console.log(`- Password for all: Demo@1234`);
  console.log(`- Conversations: 5 (4 Direct, 1 Group)`);
  console.log(
    `- Total Messages: ${
      conv1Messages.length + conv2Messages.length + conv3Messages.length + insertedHistory.length
    }`
  );
  console.log('========================================================\n');

  await mongoose.disconnect();
}

seedDatabase().catch((err) => {
  console.error('Seeding error:', err);
  process.exit(1);
});
