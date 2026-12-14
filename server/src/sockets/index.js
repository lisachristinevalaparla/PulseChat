import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { corsOriginChecker } from '../utils/corsOrigins.js';
import {
  createMessageService,
  markMessageDeliveredService,
  markMessageReadService,
  getConversationParticipantsService,
} from '../services/message.service.js';

/**
 * Active sockets presence map:
 * userSocketCount: Map<userId (string), count (number)>
 *
 * Tracks the count of active socket connections per user.
 * Multi-tab safe:
 * - 0 -> 1: emits 'presence:online', marks user isOnline: true in DB
 * - 1 -> 0: emits 'presence:offline' with lastSeen, marks user isOnline: false in DB
 * - Multiple tabs (count > 1) prevent flipping presence to offline prematurely.
 */
const userSocketCount = new Map();

let io;

/**
 * Initialise Socket.io on the HTTP server.
 * - Authenticates the handshake using the JWT in httpOnly cookie.
 * - Joins a room named after the user's ID on connection.
 * - Enforces CORS origin from CLIENT_URL with credentials: true.
 * - Implements message:send, message:delivered, message:read, typing:start, typing:stop.
 * - Logs connect / disconnect only in development.
 */
export const initSocket = (httpServer) => {
  const isDev = process.env.NODE_ENV !== 'production';

  io = new Server(httpServer, {
    cors: {
      origin: corsOriginChecker,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // ── Authentication Middleware: Validate JWT from cookie on handshake ─────────
  io.use(async (socket, next) => {
    try {
      const cookieHeader =
        socket.request.headers.cookie || socket.handshake.headers?.cookie || '';

      const tokenMatch = cookieHeader.match(/(?:^|;\s*)token=([^;]+)/);
      const authHeader = socket.handshake.headers?.authorization || '';
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      const token = tokenMatch
        ? tokenMatch[1]
        : socket.handshake.auth?.token || bearerToken || null;

      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select('-passwordHash');

      if (!user) {
        return next(new Error('Authentication error: User no longer exists'));
      }

      // Check tokenVersion for logout from all devices
      const tokenVersion = decoded.tokenVersion ?? 0;
      const currentVersion = user.tokenVersion ?? 0;
      if (tokenVersion !== currentVersion) {
        return next(new Error('Authentication error: Session revoked'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch {
      next(new Error('Authentication error: Invalid or expired token'));
    }
  });

  // ── Connection Handler ────────────────────────────────────────────────────────
  // ── Connection Handler ────────────────────────────────────────────────────────
  io.on('connection', async (socket) => {
    const userId = socket.userId;

    // Join a private room named after the user's ID
    socket.join(userId);

    // Track active socket connections for this user
    const currentCount = userSocketCount.get(userId) || 0;
    const newCount = currentCount + 1;
    userSocketCount.set(userId, newCount);

    if (isDev) {
      console.log(
        `🔌 Socket connected: ${socket.user.username} (${userId}) [active sockets: ${newCount}]`
      );
    }

    // ── EVENT: message:send ─────────────────────────────────────────────────────
    // Validate, save to DB, emit message:new to every participant's room, and acknowledge sender
    socket.on('message:send', async (data, callback) => {
      try {
        const { message, conversation } = await createMessageService({
          conversationId: data.conversationId,
          senderId: userId,
          text: data.text,
          type: data.type,
          mediaUrl: data.mediaUrl,
          fileName: data.fileName,
          fileSize: data.fileSize,
          replyTo: data.replyTo,
          clientId: data.clientId,
        });

        // Emit message:new to every participant's room (including sender's other tabs)
        conversation.participants.forEach((participantId) => {
          io.to(participantId.toString()).emit('message:new', message);
        });

        // Acknowledge to the sender with the saved message
        if (typeof callback === 'function') {
          callback({ success: true, message });
        }
      } catch (err) {
        if (typeof callback === 'function') {
          callback({ success: false, error: err.message });
        }
      }
    });

    // ── EVENT: message:delivered ────────────────────────────────────────────────
    // Update DB status to 'delivered' and emit status update to the sender
    socket.on('message:delivered', async (data, callback) => {
      try {
        const { messageId } = data || {};
        const { message } = await markMessageDeliveredService({
          messageId,
          userId,
        });

        // Emit status update to the sender's room
        io.to(message.sender.toString()).emit('message:delivered', {
          messageId: message._id,
          conversationId: message.conversationId,
          status: message.status,
          deliveredTo: userId,
        });

        if (typeof callback === 'function') {
          callback({ success: true, message });
        }
      } catch (err) {
        if (typeof callback === 'function') {
          callback({ success: false, error: err.message });
        }
      }
    });

    // ── EVENT: message:read ─────────────────────────────────────────────────────
    // Update DB status to 'read' & readBy set, and emit status update to the sender
    socket.on('message:read', async (data, callback) => {
      try {
        const { messageId } = data || {};
        const { message } = await markMessageReadService({
          messageId,
          userId,
        });

        // Enforce privacy: readReceipts false = do not emit read status
        const readerUser = await User.findById(userId).select('settings');
        const canEmitRead = readerUser?.settings?.readReceipts !== false;
        if (canEmitRead) {
          io.to(message.sender.toString()).emit('message:read', {
            messageId: message._id,
            conversationId: message.conversationId,
            status: message.status,
            readBy: userId,
          });
        }

        if (typeof callback === 'function') {
          callback({ success: true, message });
        }
      } catch (err) {
        if (typeof callback === 'function') {
          callback({ success: false, error: err.message });
        }
      }
    });

    // ── EVENT: typing:start ─────────────────────────────────────────────────────
    // Forward typing indicator to other conversation participants only
    socket.on('typing:start', async (data) => {
      try {
        const { conversationId } = data || {};
        const participants = await getConversationParticipantsService({
          conversationId,
          userId,
        });

        participants.forEach((pId) => {
          if (pId.toString() !== userId) {
            io.to(pId.toString()).emit('typing:start', {
              conversationId,
              userId,
              username: socket.user.username,
            });
          }
        });
      } catch {
        // Non-blocking silent fail for transient typing events
      }
    });

    // ── EVENT: typing:stop ──────────────────────────────────────────────────────
    // Forward typing stop to other conversation participants only
    socket.on('typing:stop', async (data) => {
      try {
        const { conversationId } = data || {};
        const participants = await getConversationParticipantsService({
          conversationId,
          userId,
        });

        participants.forEach((pId) => {
          if (pId.toString() !== userId) {
            io.to(pId.toString()).emit('typing:stop', {
              conversationId,
              userId,
              username: socket.user.username,
            });
          }
        });
      } catch {
        // Non-blocking silent fail for transient typing events
      }
    });

    // ── Disconnect Handler ──────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      const currentCount = userSocketCount.get(userId) || 1;
      const newCount = currentCount - 1;

      if (isDev) {
        console.log(
          `🔌 Socket disconnected: ${socket.user.username} (${userId}) [remaining sockets: ${Math.max(0, newCount)}]`
        );
      }

      // If count reaches 0, all tabs/connections are closed: emit offline & update lastSeen
      if (newCount <= 0) {
        userSocketCount.delete(userId);
        const lastSeen = new Date();
        try {
          await User.findByIdAndUpdate(userId, {
            isOnline: false,
            lastSeen,
          });
        } catch (err) {
          console.error(`Failed to update isOnline/lastSeen for user ${userId}:`, err.message);
        }

        // Enforce privacy: lastSeenVisibility nobody = hide lastSeen; onlineStatusVisible false = do not emit presence
        const freshUser = await User.findById(userId).select('settings');
        const isPresenceVisible = freshUser?.settings?.onlineStatusVisible !== false;
        const lastSeenVisibility = freshUser?.settings?.lastSeenVisibility || 'everyone';
        const maskedLastSeen = lastSeenVisibility === 'nobody' ? null : lastSeen;

        if (isPresenceVisible) {
          io.emit('presence:offline', {
            userId,
            isOnline: false,
            lastSeen: maskedLastSeen,
          });
          io.emit('onlineUsers', Array.from(userSocketCount.keys()));
        }
      } else {
        // User still has active sockets/tabs open; status remains online
        userSocketCount.set(userId, newCount);
      }
    });

    // ── Asynchronous Presence Handling ──────────────────────────────────────────
    // When count transitions 0 -> 1, update DB and emit presence:online
    if (currentCount === 0) {
      try {
        await User.findByIdAndUpdate(userId, { isOnline: true });
      } catch (err) {
        console.error(`Failed to update isOnline for user ${userId}:`, err.message);
      }
      // Enforce privacy: onlineStatusVisible false = do not emit presence
      const currentUser = await User.findById(userId).select('settings');
      if (currentUser?.settings?.onlineStatusVisible !== false) {
        io.emit('presence:online', { userId, isOnline: true });
      }
    }

    // Send the connecting client the list of currently online contacts (filtering out hidden users)
    const allOnlineIds = Array.from(userSocketCount.keys());
    const hiddenUsers = await User.find({
      _id: { $in: allOnlineIds },
      'settings.onlineStatusVisible': false,
    }).select('_id');
    const hiddenSet = new Set(hiddenUsers.map((u) => u._id.toString()));
    const visibleOnlineList = allOnlineIds.filter((id) => id === userId || !hiddenSet.has(id));

    socket.emit('presence:list', visibleOnlineList);
    socket.emit('onlineUsers', visibleOnlineList); // compatibility with existing stores
    io.emit('onlineUsers', visibleOnlineList);
  });

  if (isDev) {
    console.log('⚡ Socket.io initialised with real-time events and CORS');
  }
};

export const getSocketIO = () => io;

/** Returns array of all currently online user IDs */
export const getOnlineUsers = () => Array.from(userSocketCount.keys());

/** Returns active socket count for a specific user ID */
export const getUserSocketCount = (userId) => userSocketCount.get(userId?.toString()) || 0;

/** Returns boolean indicating if user is currently online */
export const isUserOnline = (userId) => (userSocketCount.get(userId?.toString()) || 0) > 0;

/**
 * Force disconnect all active sockets for a specific user ID across devices/tabs.
 */
export const disconnectUserSockets = (userId) => {
  if (!io || !userId) return;
  const room = userId.toString();
  io.in(room).disconnectSockets(true);
  userSocketCount.delete(room);
};
