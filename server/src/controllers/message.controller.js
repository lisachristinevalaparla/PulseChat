import { z } from 'zod';
import Message from '../models/Message.js';
import Conversation from '../models/Conversation.js';
import { createError } from '../utils/createError.js';
import { getSocketIO } from '../sockets/index.js';
import {
  createMessageService,
  markMessageReadService,
} from '../services/message.service.js';

// ── Zod Schemas ─────────────────────────────────────────────────────────────
const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const getMessagesQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

const deleteModeSchema = z.object({
  mode: z.enum(['me', 'everyone']).default('me'),
});

// ── Controllers ─────────────────────────────────────────────────────────────

/**
 * GET /api/messages/:conversationId?cursor=&limit=30
 * Cursor pagination (by createdAt), newest first, excluding messages deletedFor the current user.
 * User must be a participant, else 403.
 */
export const getMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;

    if (!objectIdRegex.test(conversationId)) {
      throw createError(400, 'Invalid conversation ID');
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw createError(404, 'Conversation not found');
    }

    const isParticipant = conversation.participants.some(
      (p) => p.toString() === req.user._id.toString()
    );
    if (!isParticipant) {
      throw createError(403, 'Forbidden: You are not a participant in this conversation');
    }

    const { cursor, limit } = getMessagesQuerySchema.parse(req.query);

    const query = {
      conversationId,
      deletedFor: { $ne: req.user._id },
    };

    if (cursor) {
      const cursorDate = new Date(cursor);
      if (!isNaN(cursorDate.getTime())) {
        query.createdAt = { $lt: cursorDate };
      }
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .populate('sender', 'name username avatar')
      .populate({
        path: 'replyTo',
        select: 'text type mediaUrl sender createdAt deletedForEveryone',
        populate: { path: 'sender', select: 'name username avatar' },
      });

    let hasMore = false;
    let nextCursor = null;

    if (messages.length > limit) {
      hasMore = true;
      messages.pop();
      nextCursor = messages[messages.length - 1].createdAt.toISOString();
    }

    res.status(200).json({
      success: true,
      messages,
      hasMore,
      nextCursor,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/messages
 * Creates a message using shared createMessageService, updates conversation.lastMessage and updatedAt.
 * Broadcasts to conversation participant rooms via Socket.io.
 */
export const sendMessage = async (req, res, next) => {
  try {
    const conversationId = req.body.conversationId || req.params.conversationId;
    const { text, type, mediaUrl, fileName, fileSize, replyTo } = req.body;

    const { message, conversation } = await createMessageService({
      conversationId,
      senderId: req.user._id,
      text,
      type,
      mediaUrl,
      fileName,
      fileSize,
      replyTo,
    });

    // Real-time broadcast to all participants' rooms
    const io = getSocketIO();
    if (io) {
      conversation.participants.forEach((participantId) => {
        io.to(participantId.toString()).emit('message:new', message);
        io.to(participantId.toString()).emit('newMessage', message); // legacy compatibility
      });
    }

    res.status(201).json({
      success: true,
      message,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/messages/:id/read
 * Mark a message as read for the current user using shared markMessageReadService.
 */
export const markMessageRead = async (req, res, next) => {
  try {
    const { id } = req.params;

    const { message } = await markMessageReadService({
      messageId: id,
      userId: req.user._id,
    });

    // Enforce privacy: readReceipts false = do not emit read status
    const canEmitRead = req.user?.settings?.readReceipts !== false;
    const io = getSocketIO();
    if (io && canEmitRead) {
      io.to(message.sender.toString()).emit('message:read', {
        messageId: message._id,
        conversationId: message.conversationId,
        status: message.status,
        readBy: req.user._id,
      });
      io.to(message.sender.toString()).emit('messageRead', {
        messageId: message._id,
        conversationId: message.conversationId,
        readBy: req.user._id,
      });
    }

    res.status(200).json({
      success: true,
      message,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/messages/:id?mode=me|everyone
 */
export const deleteMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!objectIdRegex.test(id)) {
      throw createError(400, 'Invalid message ID');
    }

    const { mode } = deleteModeSchema.parse(req.query);

    const message = await Message.findById(id);
    if (!message) {
      throw createError(404, 'Message not found');
    }

    const conversation = await Conversation.findById(message.conversationId);
    if (!conversation) {
      throw createError(404, 'Conversation not found');
    }

    const isParticipant = conversation.participants.some(
      (p) => p.toString() === req.user._id.toString()
    );
    if (!isParticipant) {
      throw createError(403, 'Forbidden: You are not a participant in this conversation');
    }

    // ── Mode: me ────────────────────────────────────────────────────────────
    if (mode === 'me') {
      const alreadyDeletedForMe = message.deletedFor.some(
        (userId) => userId.toString() === req.user._id.toString()
      );

      if (!alreadyDeletedForMe) {
        message.deletedFor.push(req.user._id);
        await message.save();
      }

      return res.status(200).json({
        success: true,
        message: 'Message deleted for you',
        messageId: id,
        mode: 'me',
      });
    }

    // ── Mode: everyone ──────────────────────────────────────────────────────
    if (mode === 'everyone') {
      if (message.sender.toString() !== req.user._id.toString()) {
        throw createError(403, 'You can only delete your own messages for everyone');
      }

      const sixtyMinutesMs = 60 * 60 * 1000;
      const messageAgeMs = Date.now() - new Date(message.createdAt).getTime();

      if (messageAgeMs > sixtyMinutesMs) {
        throw createError(400, 'Messages can only be deleted for everyone within 60 minutes');
      }

      message.deletedForEveryone = true;
      message.text = 'This message was deleted';
      message.mediaUrl = '';
      await message.save();

      // Notify all participants via personal rooms
      const io = getSocketIO();
      if (io) {
        conversation.participants.forEach((participantId) => {
          io.to(participantId.toString()).emit('message:deleted', {
            messageId: message._id,
            conversationId: message.conversationId,
            deletedForEveryone: true,
          });
          io.to(participantId.toString()).emit('messageDeleted', {
            messageId: message._id,
            conversationId: message.conversationId,
            deletedForEveryone: true,
          });
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Message deleted for everyone',
        messageId: id,
        mode: 'everyone',
      });
    }
  } catch (err) {
    next(err);
  }
};
