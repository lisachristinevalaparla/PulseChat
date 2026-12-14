import { z } from 'zod';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { createError } from '../utils/createError.js';
import { getSocketIO } from '../sockets/index.js';

// ── Zod Schemas ─────────────────────────────────────────────────────────────
const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format');

const directConversationSchema = z.object({
  userId: objectIdSchema,
});

const groupConversationSchema = z.object({
  isGroup: z.literal(true),
  name: z
    .string({ required_error: 'Group name is required' })
    .trim()
    .min(1, 'Group name cannot be empty')
    .max(50, 'Group name cannot exceed 50 characters'),
  memberIds: z
    .array(objectIdSchema, { required_error: 'memberIds array is required' })
    .min(1, 'At least one member is required to form a group'),
});

const createConversationSchema = z.union([directConversationSchema, groupConversationSchema]);

// ── Controllers ─────────────────────────────────────────────────────────────

/**
 * POST /api/conversations
 * Creates or retrieves a 1-to-1 conversation, or creates a new group conversation.
 */
export const createOrGetConversation = async (req, res, next) => {
  try {
    const parseResult = createConversationSchema.safeParse(req.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || 'Validation failed';
      throw createError(400, firstIssue, parseResult.error.issues);
    }

    const payload = parseResult.data;

    // ── Case 1: Group conversation ──────────────────────────────────────────
    if ('isGroup' in payload && payload.isGroup === true) {
      const { name, memberIds } = payload;

      // Filter duplicates and remove self if inadvertently included in memberIds
      const validMemberIds = [...new Set(memberIds.filter((id) => id !== req.user._id.toString()))];

      if (validMemberIds.length === 0) {
        throw createError(400, 'A group conversation must include at least one other member');
      }

      // Verify all member IDs exist in DB
      const existingMembers = await User.find({ _id: { $in: validMemberIds } }).select('_id');
      if (existingMembers.length !== validMemberIds.length) {
        throw createError(404, 'One or more selected group members do not exist');
      }

      const allParticipants = [req.user._id, ...validMemberIds];

      const newGroup = await Conversation.create({
        participants: allParticipants,
        isGroup: true,
        groupName: name.trim(),
        admin: req.user._id,
      });

      await newGroup.populate([
        { path: 'participants', select: '-passwordHash' },
        { path: 'admin', select: '-passwordHash' },
      ]);

      const groupPayload = {
        ...newGroup.toObject(),
        unreadCount: 0,
      };

      // Notify all other members in real-time via their personal socket rooms
      const io = getSocketIO();
      if (io) {
        validMemberIds.forEach((mId) => {
          io.to(mId.toString()).emit('conversation:new', groupPayload);
        });
      }

      return res.status(201).json({
        success: true,
        conversation: groupPayload,
      });
    }

    // ── Case 2: 1-to-1 direct conversation ──────────────────────────────────
    const { userId } = payload;

    if (userId === req.user._id.toString()) {
      throw createError(400, 'Cannot create a conversation with yourself');
    }

    // Verify recipient exists
    const recipient = await User.findById(userId);
    if (!recipient) {
      throw createError(404, 'User not found');
    }

    // Check if 1-to-1 conversation already exists
    let conversation = await Conversation.findOne({
      isGroup: false,
      participants: { $all: [req.user._id, userId], $size: 2 },
    })
      .populate('participants', '-passwordHash')
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name username avatar' },
      });

    if (conversation) {
      // Calculate unread count for existing conversation
      const unreadCount = await Message.countDocuments({
        conversationId: conversation._id,
        sender: { $ne: req.user._id },
        readBy: { $ne: req.user._id },
        deletedFor: { $ne: req.user._id },
        deletedForEveryone: false,
      });

      return res.status(200).json({
        success: true,
        conversation: {
          ...conversation.toObject(),
          unreadCount,
        },
      });
    }

    // Create new 1-to-1 conversation
    conversation = await Conversation.create({
      participants: [req.user._id, userId],
      isGroup: false,
    });

    await conversation.populate('participants', '-passwordHash');

    return res.status(201).json({
      success: true,
      conversation: {
        ...conversation.toObject(),
        unreadCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/conversations
 * Retrieves all conversations for the authenticated user sorted by updatedAt desc,
 * populated with participants, lastMessage (with sender), and dynamic unreadCount.
 */
export const getMyConversations = async (req, res, next) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .sort({ updatedAt: -1 })
      .populate('participants', '-passwordHash')
      .populate('admin', '-passwordHash')
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name username avatar' },
      });

    if (conversations.length === 0) {
      return res.status(200).json({
        success: true,
        conversations: [],
      });
    }

    const conversationIds = conversations.map((c) => c._id);

    // Aggregate unread message counts for all conversations in a single database query
    const unreadAggregations = await Message.aggregate([
      {
        $match: {
          conversationId: { $in: conversationIds },
          sender: { $ne: req.user._id },
          readBy: { $ne: req.user._id },
          deletedFor: { $ne: req.user._id },
          deletedForEveryone: false,
        },
      },
      {
        $group: {
          _id: '$conversationId',
          count: { $sum: 1 },
        },
      },
    ]);

    const unreadMap = {};
    for (const item of unreadAggregations) {
      unreadMap[item._id.toString()] = item.count;
    }

    const conversationsWithUnread = conversations.map((conv) => {
      const obj = conv.toObject();
      if (Array.isArray(obj.participants)) {
        obj.participants = obj.participants.map((p) => {
          if (p._id && p._id.toString() !== req.user._id.toString()) {
            if (p.settings?.lastSeenVisibility === 'nobody') {
              p.lastSeen = null;
            }
            if (p.settings?.onlineStatusVisible === false) {
              p.isOnline = false;
            }
          }
          return p;
        });
      }
      return {
        ...obj,
        unreadCount: unreadMap[conv._id.toString()] || 0,
      };
    });

    res.status(200).json({
      success: true,
      conversations: conversationsWithUnread,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/conversations/:id/add-members
 * Admin adds one or more members to the group.
 */
export const addGroupMembers = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { memberIds, userId } = req.body;

    const idsToAdd = Array.isArray(memberIds) ? memberIds : userId ? [userId] : [];
    if (idsToAdd.length === 0) {
      throw createError(400, 'At least one member ID is required');
    }

    const conversation = await Conversation.findOne({ _id: id, isGroup: true });
    if (!conversation) {
      throw createError(404, 'Group conversation not found');
    }

    if (conversation.admin.toString() !== req.user._id.toString()) {
      throw createError(403, 'Forbidden: Only group admins can add members');
    }

    // Filter out users already in the group
    const currentParticipantStrings = conversation.participants.map((p) => p.toString());
    const newMemberIds = [...new Set(idsToAdd)].filter(
      (mId) => !currentParticipantStrings.includes(mId.toString())
    );

    if (newMemberIds.length === 0) {
      throw createError(400, 'Selected user(s) are already members of this group');
    }

    // Verify users exist
    const validUsers = await User.find({ _id: { $in: newMemberIds } }).select('_id');
    if (validUsers.length !== newMemberIds.length) {
      throw createError(404, 'One or more user IDs could not be found');
    }

    conversation.participants.push(...newMemberIds);
    await conversation.save();

    await conversation.populate([
      { path: 'participants', select: '-passwordHash' },
      { path: 'admin', select: '-passwordHash' },
      {
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name username avatar' },
      },
    ]);

    const updatedGroup = {
      ...conversation.toObject(),
      unreadCount: 0,
    };

    // Real-time broadcast
    const io = getSocketIO();
    if (io) {
      // 1. Notify existing participants
      currentParticipantStrings.forEach((pId) => {
        io.to(pId).emit('group:updated', updatedGroup);
      });
      // 2. Deliver new conversation to newly added members
      newMemberIds.forEach((mId) => {
        io.to(mId.toString()).emit('conversation:new', updatedGroup);
      });
    }

    res.status(200).json({
      success: true,
      conversation: updatedGroup,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/conversations/:id/remove-member
 * Admin removes a member from the group.
 */
export const removeGroupMember = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;

    if (!userId) {
      throw createError(400, 'userId is required to remove a member');
    }

    const conversation = await Conversation.findOne({ _id: id, isGroup: true });
    if (!conversation) {
      throw createError(404, 'Group conversation not found');
    }

    if (conversation.admin.toString() !== req.user._id.toString()) {
      throw createError(403, 'Forbidden: Only group admins can remove members');
    }

    if (userId.toString() === req.user._id.toString()) {
      throw createError(400, 'Admin cannot remove themselves; use leave group instead');
    }

    const initialLength = conversation.participants.length;
    conversation.participants = conversation.participants.filter(
      (p) => p.toString() !== userId.toString()
    );

    if (conversation.participants.length === initialLength) {
      throw createError(404, 'User is not a participant in this group');
    }

    await conversation.save();

    await conversation.populate([
      { path: 'participants', select: '-passwordHash' },
      { path: 'admin', select: '-passwordHash' },
      {
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name username avatar' },
      },
    ]);

    const updatedGroup = {
      ...conversation.toObject(),
      unreadCount: 0,
    };

    // Real-time notify remaining members & removed member
    const io = getSocketIO();
    if (io) {
      conversation.participants.forEach((p) => {
        io.to(p._id.toString()).emit('group:updated', updatedGroup);
      });
      io.to(userId.toString()).emit('group:member_removed', {
        conversationId: id,
        userId,
      });
    }

    res.status(200).json({
      success: true,
      conversation: updatedGroup,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/conversations/:id/leave
 * A participant leaves the group.
 */
export const leaveGroup = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user._id.toString();

    const conversation = await Conversation.findOne({ _id: id, isGroup: true });
    if (!conversation) {
      throw createError(404, 'Group conversation not found');
    }

    const isMember = conversation.participants.some((p) => p.toString() === userId);
    if (!isMember) {
      throw createError(400, 'You are not a member of this group');
    }

    conversation.participants = conversation.participants.filter(
      (p) => p.toString() !== userId
    );

    // If leaving user was admin, reassign to next member if any exist
    if (conversation.admin.toString() === userId) {
      if (conversation.participants.length > 0) {
        conversation.admin = conversation.participants[0];
      }
    }

    // If no members left, delete the group
    if (conversation.participants.length === 0) {
      await Conversation.findByIdAndDelete(id);
      return res.status(200).json({
        success: true,
        message: 'Group deleted as all members left',
        conversationId: id,
      });
    }

    await conversation.save();

    await conversation.populate([
      { path: 'participants', select: '-passwordHash' },
      { path: 'admin', select: '-passwordHash' },
      {
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name username avatar' },
      },
    ]);

    const updatedGroup = {
      ...conversation.toObject(),
      unreadCount: 0,
    };

    const io = getSocketIO();
    if (io) {
      conversation.participants.forEach((p) => {
        io.to(p._id.toString()).emit('group:updated', updatedGroup);
      });
      io.to(userId).emit('group:member_removed', {
        conversationId: id,
        userId,
      });
    }

    res.status(200).json({
      success: true,
      message: 'You have left the group',
      conversationId: id,
    });
  } catch (err) {
    next(err);
  }
};
