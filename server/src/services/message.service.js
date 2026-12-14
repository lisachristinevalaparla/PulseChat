import { z } from 'zod';
import Message from '../models/Message.js';
import Conversation from '../models/Conversation.js';
import { createError } from '../utils/createError.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const sendMessageValidation = z
  .object({
    conversationId: z.string().regex(objectIdRegex, 'Invalid conversation ID'),
    text: z.string().trim().optional().default(''),
    type: z.enum(['text', 'image', 'file']).optional().default('text'),
    mediaUrl: z.string().trim().optional().default(''),
    fileName: z.string().optional().default(''),
    fileSize: z.number().optional().default(0),
    replyTo: z.string().regex(objectIdRegex, 'Invalid reply message ID').optional().nullable(),
    clientId: z.string().max(100).optional().default(''),
  })
  .refine((data) => data.text.length > 0 || data.mediaUrl.length > 0, {
    message: 'Message must have text or mediaUrl',
  });

/**
 * Creates and saves a new message in the database, bumps conversation metadata.
 * Used by both REST POST /api/messages and Socket "message:send".
 */
export const createMessageService = async ({
  conversationId,
  senderId,
  text = '',
  type = 'text',
  mediaUrl = '',
  fileName = '',
  fileSize = 0,
  replyTo = null,
  clientId = '',
}) => {
  const parseResult = sendMessageValidation.safeParse({
    conversationId: conversationId?.toString(),
    text,
    type,
    mediaUrl,
    fileName,
    fileSize,
    replyTo: replyTo?.toString() || null,
    clientId: clientId || '',
  });

  if (!parseResult.success) {
    const firstIssue = parseResult.error.issues[0]?.message || 'Validation failed';
    throw createError(400, firstIssue, parseResult.error.issues);
  }

  const data = parseResult.data;

  // Verify conversation existence & participant authorization
  const conversation = await Conversation.findById(data.conversationId);
  if (!conversation) {
    throw createError(404, 'Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === senderId.toString()
  );
  if (!isParticipant) {
    throw createError(403, 'Forbidden: You are not a participant in this conversation');
  }

  // Create message
  const message = await Message.create({
    conversationId: data.conversationId,
    sender: senderId,
    text: data.text,
    type: data.type,
    mediaUrl: data.mediaUrl,
    fileName: data.fileName || '',
    fileSize: data.fileSize || 0,
    replyTo: data.replyTo || null,
    clientId: data.clientId || '',
    status: 'sent',
    readBy: [senderId],
  });

  // Update conversation's lastMessage pointer and bump updatedAt
  conversation.lastMessage = message._id;
  conversation.updatedAt = new Date();
  await conversation.save();

  // Populate sender & replyTo for response/emission
  await message.populate([
    { path: 'sender', select: 'name username avatar' },
    {
      path: 'replyTo',
      select: 'text type mediaUrl sender createdAt deletedForEveryone',
      populate: { path: 'sender', select: 'name username avatar' },
    },
  ]);

  return { message, conversation };
};

/**
 * Marks a message as delivered.
 * Used by Socket "message:delivered".
 */
export const markMessageDeliveredService = async ({ messageId, userId }) => {
  if (!objectIdRegex.test(messageId?.toString())) {
    throw createError(400, 'Invalid message ID');
  }

  const message = await Message.findById(messageId);
  if (!message) {
    throw createError(404, 'Message not found');
  }

  const conversation = await Conversation.findById(message.conversationId);
  if (!conversation) {
    throw createError(404, 'Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId.toString()
  );
  if (!isParticipant) {
    throw createError(403, 'Forbidden: Access denied');
  }

  // Only transition from sent -> delivered if user is recipient
  if (message.status === 'sent' && message.sender.toString() !== userId.toString()) {
    message.status = 'delivered';
    await message.save();
  }

  return { message, conversation };
};

/**
 * Marks a message as read.
 * Used by REST PATCH /api/messages/:id/read and Socket "message:read".
 */
export const markMessageReadService = async ({ messageId, userId }) => {
  if (!objectIdRegex.test(messageId?.toString())) {
    throw createError(400, 'Invalid message ID');
  }

  const message = await Message.findById(messageId);
  if (!message) {
    throw createError(404, 'Message not found');
  }

  const conversation = await Conversation.findById(message.conversationId);
  if (!conversation) {
    throw createError(404, 'Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId.toString()
  );
  if (!isParticipant) {
    throw createError(403, 'Forbidden: Access denied');
  }

  const alreadyRead = message.readBy.some(
    (id) => id.toString() === userId.toString()
  );

  if (!alreadyRead) {
    message.readBy.push(userId);
    if (message.sender.toString() !== userId.toString()) {
      message.status = 'read';
    }
    await message.save();
  }

  return { message, conversation };
};

/**
 * Fetches conversation participants after verifying user membership.
 * Used by typing:start and typing:stop socket events.
 */
export const getConversationParticipantsService = async ({ conversationId, userId }) => {
  if (!objectIdRegex.test(conversationId?.toString())) {
    throw createError(400, 'Invalid conversation ID');
  }

  const conversation = await Conversation.findById(conversationId).select('participants');
  if (!conversation) {
    throw createError(404, 'Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId.toString()
  );
  if (!isParticipant) {
    throw createError(403, 'Forbidden: Access denied');
  }

  return conversation.participants;
};
