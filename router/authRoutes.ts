import express from 'express';
import {
  register,
  login,
  verifyEmail,
  resendVerification,
} from '../controllers/authController';
import {
  validateRegister,
  validateLogin,
  validateResendVerification,
  handleValidationErrors,
} from '../middleware/validation';
import { authenticateToken, AuthRequest } from '../middleware/authMiddleware';

const router = express.Router();

// Public routes
router.post(
  '/register',
  validateRegister,
  handleValidationErrors,
  register
);

router.post(
  '/login',
  validateLogin,
  handleValidationErrors,
  login
);

router.get('/verify-email', verifyEmail);

router.post(
  '/resend-verification',
  validateResendVerification,
  handleValidationErrors,
  resendVerification
);

// Protected route misoli
router.get('/profile', authenticateToken, (req: AuthRequest, res) => {
  res.json({
    message: 'Bu himoyalangan route',
    userId: req.userId,
    email: req.email,
  });
});

export default router;