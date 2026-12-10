import { createHash } from 'node:crypto';
import type { Request } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';

const loginWindowMs = 15 * 60 * 1000;

export const loginByIp = {
  name: 'login-ip',
  windowMs: loginWindowMs,
  limit: 50,
};

export const loginByIpAndEmail = {
  name: 'login-ip-email',
  windowMs: loginWindowMs,
  limit: 10,
  keyGenerator: (req: Request) => {
    const ip = ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    const email = req.body.email.trim().toLowerCase();
    const emailHash = createHash('sha256').update(email).digest('hex');

    return `${ip}:${emailHash}`;
  },
};

export const forgotPasswordByIp = {
  name: 'forgot-password-ip',
  windowMs: 15 * 60 * 1000,
  limit: 10,
};

export const verifyResetOtpByIp = {
  name: 'verify-reset-otp-ip',
  windowMs: 15 * 60 * 1000,
  limit: 10,
};

export const resetPasswordByIp = {
  name: 'reset-password-ip',
  windowMs: 15 * 60 * 1000,
  limit: 10,
};

export const verifyEmailOtpByIp = {
  name: 'verify-email-otp-ip',
  windowMs: 15 * 60 * 1000,
  limit: 10,
};

export const signupByIp = {
  name: 'signup-ip',
  windowMs: 15 * 60 * 1000,
  limit: 10,
};

export const publisherSignupByIp = {
  name: 'publisher-signup-ip',
  windowMs: 15 * 60 * 1000,
  limit: 5,
};

export const refreshByIp = {
  name: 'refresh-ip',
  windowMs: 15 * 60 * 1000,
  limit: 120,
};
