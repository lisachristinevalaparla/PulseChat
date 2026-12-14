import express from 'express';
import {
  createOrGetConversation,
  getMyConversations,
  addGroupMembers,
  removeGroupMember,
  leaveGroup,
} from '../controllers/conversation.controller.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect); // All conversation routes require authentication

router.post('/', createOrGetConversation);
router.get('/', getMyConversations);

// Group management routes
router.patch('/:id/add-members', addGroupMembers);
router.patch('/:id/remove-member', removeGroupMember);
router.post('/:id/leave', leaveGroup);

export default router;
