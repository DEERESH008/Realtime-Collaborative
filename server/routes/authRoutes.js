import express from 'express';
import {
  registerUser,
  verifyOtp,
  resendOtp,
  loginUser,
  googleLogin,updateUserProfile
} from '../controllers/authController.js';

import { protect } from '../middleware/authMiddleware.js';


const router = express.Router();

router.post('/register', registerUser);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/login', loginUser);
router.post('/google', googleLogin);

router.put('/profile', protect, updateUserProfile);

export default router;
