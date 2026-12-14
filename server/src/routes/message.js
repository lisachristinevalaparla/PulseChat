import express from 'express';
import {
  getMessages,
  sendMessage,
  markMessageRead,
  deleteMessage,
} from '../controllers/message.controller.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect); // all message routes require authentication

// Message creation: supports both POST /api/messages and legacy POST /api/messages/:conversationId
router.post('/', sendMessage);
router.post('/:conversationId', sendMessage);

// Message retrieval with cursor pagination: GET /api/messages/:conversationId
router.get('/:conversationId', getMessages);

// Mark read: PATCH /api/messages/:id/read
router.patch('/:id/read', markMessageRead);

// Delete: DELETE /api/messages/:id?mode=me|everyone
router.delete('/:id', deleteMessage);

export default router;
