import { body, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';

export const validateRegister = [
  body('email')
    .isEmail()
    .withMessage('To\'g\'ri email kiriting')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Parol kamida 6 ta belgidan iborat bo\'lishi kerak'),
  body('full_name')
    .trim()
    .isLength({ min: 2 })
    .withMessage('Ism kamida 2 ta belgidan iborat bo\'lishi kerak'),
];

export const validateLogin = [
  body('email')
    .isEmail()
    .withMessage('To\'g\'ri email kiriting')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Parol kiritilishi shart'),
];

export const validateResendVerification = [
  body('email')
    .isEmail()
    .withMessage('To\'g\'ri email kiriting')
    .normalizeEmail(),
];

export const handleValidationErrors = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return;
  }
  next();
};