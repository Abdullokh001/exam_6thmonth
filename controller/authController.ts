import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import pool from '../config/database';
import { sendVerificationEmail } from '../services/emailService';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

// Register
export const register = async (req: Request, res: Response): Promise<void> => {
  const { email, password, full_name } = req.body;

  try {
    // Email mavjudligini tekshirish
    const userExists = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    if (userExists.rows.length > 0) {
      res.status(400).json({ message: 'Bu email allaqachon ro\'yxatdan o\'tgan' });
      return;
    }

    // Parolni hash qilish
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Foydalanuvchini yaratish
    const newUser = await pool.query(
      'INSERT INTO users (email, password_hash, full_name) VALUES ($1, $2, $3) RETURNING id, email, full_name, is_verified',
      [email, passwordHash, full_name]
    );

    const user = newUser.rows[0];

    // Verification token yaratish
    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 soat

    await pool.query(
      'INSERT INTO verification_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, token, expiresAt]
    );

    // Email yuborish
    await sendVerificationEmail(email, token);

    res.status(201).json({
      message: 'Ro\'yxatdan o\'tish muvaffaqiyatli! Emailingizni tasdiqlang.',
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        is_verified: user.is_verified,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Serverda xatolik yuz berdi' });
  }
};

// Login
export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;

  try {
    // Foydalanuvchini topish
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      res.status(401).json({ message: 'Email yoki parol noto\'g\'ri' });
      return;
    }

    const user = result.rows[0];

    // Parolni tekshirish
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      res.status(401).json({ message: 'Email yoki parol noto\'g\'ri' });
      return;
    }

    // Email tasdiqlanganligini tekshirish
    if (!user.is_verified) {
      res.status(403).json({ 
        message: 'Emailingiz tasdiqlanmagan. Iltimos, emailingizni tekshiring.' 
      });
      return;
    }

    // JWT token yaratish
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.status(200).json({
      message: 'Tizimga kirish muvaffaqiyatli',
      token,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        is_verified: user.is_verified,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Serverda xatolik yuz berdi' });
  }
};

// Verify Email
export const verifyEmail = async (req: Request, res: Response): Promise<void> => {
  const { token } = req.query;

  if (!token || typeof token !== 'string') {
    res.status(400).json({ message: 'Token topilmadi' });
    return;
  }

  try {
    // Tokenni tekshirish
    const result = await pool.query(
      'SELECT * FROM verification_tokens WHERE token = $1',
      [token]
    );

    if (result.rows.length === 0) {
      res.status(400).json({ message: 'Noto\'g\'ri yoki yaroqsiz token' });
      return;
    }

    const verificationToken = result.rows[0];

    // Token muddatini tekshirish
    if (new Date() > new Date(verificationToken.expires_at)) {
      res.status(400).json({ message: 'Token muddati o\'tgan' });
      return;
    }

    // Foydalanuvchini tasdiqlash
    await pool.query(
      'UPDATE users SET is_verified = true WHERE id = $1',
      [verificationToken.user_id]
    );

    // Tokenni o'chirish
    await pool.query(
      'DELETE FROM verification_tokens WHERE token = $1',
      [token]
    );

    res.status(200).json({ message: 'Email muvaffaqiyatli tasdiqlandi!' });
  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({ message: 'Serverda xatolik yuz berdi' });
  }
};

// Resend Verification Email
export const resendVerification = async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body;

  try {
    // Foydalanuvchini topish
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Foydalanuvchi topilmadi' });
      return;
    }

    const user = result.rows[0];

    if (user.is_verified) {
      res.status(400).json({ message: 'Email allaqachon tasdiqlangan' });
      return;
    }

    // Eski tokenlarni o'chirish
    await pool.query(
      'DELETE FROM verification_tokens WHERE user_id = $1',
      [user.id]
    );

    // Yangi token yaratish
    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await pool.query(
      'INSERT INTO verification_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, token, expiresAt]
    );

    // Email yuborish
    await sendVerificationEmail(email, token);

    res.status(200).json({ message: 'Tasdiqlash emaili qayta yuborildi' });
  } catch (error) {
    console.error('Resend verification error:', error);
    res.status(500).json({ message: 'Serverda xatolik yuz berdi' });
  }
};