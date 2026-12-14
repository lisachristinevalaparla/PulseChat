import express from 'express';
import {
  register,
  login,
  logout,
  getMe,
  changePassword,
  logoutAll,
  deleteAccount,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

// Account security routes
router.patch('/password', protect, changePassword);
router.post('/change-password', protect, changePassword);
router.post('/logout-all', protect, logoutAll);
router.delete('/account', protect, deleteAccount);

export default router;
