import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { sendResetEmail } from '../utils/sendEmail.js';

const cookieOptions = {
  httpOnly: true,
  secure: env.isProd,                    // prod me HTTPS only
  sameSite: env.isProd ? 'none' : 'lax', // frontend/backend alag domain par ho to 'none' chahiye
  maxAge: 24 * 60 * 60 * 1000,
  path: '/',
};

const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 12);

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, language: u.language || 'en' });

const sendToken = (res, user, status = 200) => {
  const token = jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    algorithm: 'HS256',
  });
  res.cookie('token', token, cookieOptions);
  res.status(status).json({ user: publicUser(user), token });
};

export const register = async (req, res) => {
  const { name, email, password } = req.body;

  const superAdminExists = await User.exists({ role: 'super_admin' });
  if (superAdminExists) {
    return res.status(403).json({ message: 'Registration is closed. A super admin already exists' });
  }

  const exists = await User.findOne({ email });
  if (exists) return res.status(409).json({ message: 'This email is already registered' });

  const hashed = await bcrypt.hash(password, 12);
  try {
    const user = await User.create({ name, email, password: hashed });
    sendToken(res, user, 201);
  } catch (err) {
    if (err.code === 11000) {
      // Agar do log ek saath register karein to database doosre ko yahan rok deta hai
      if (err.keyPattern?.role || /role_1/.test(err.message)) {
        return res.status(403).json({ message: 'Registration is closed. A super admin already exists' });
      }
      return res.status(409).json({ message: 'This email is already registered' });
    }
    throw err;
  }
};

const ATTEMPT_WINDOW_MS = 60 * 1000; // 1 minute window
const LOCKOUT_THRESHOLD = 10;        // 10 failed attempts within 1 minute

const getLockoutDurationMs = (stage) => {
  if (stage <= 1) return 10 * 60 * 1000;  // 1st lockout: 10 minutes
  if (stage === 2) return 30 * 60 * 1000; // 2nd lockout: 30 minutes
  if (stage === 3) return 60 * 60 * 1000; // 3rd lockout: 1 hour (60 minutes)
  return Math.min(stage * 60 * 60 * 1000, 24 * 60 * 60 * 1000); // 4th+: 2 hours, 3 hours...
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  const now = Date.now();

  const user = await User.findOne({ email }).select(
    '+password +failedLoginAttempts +failedAttemptWindowStart +lockoutStage +lockUntil'
  );

  // 1. Check if user is currently locked out
  if (user && user.lockUntil && user.lockUntil.getTime() > now) {
    const remainingMs = user.lockUntil.getTime() - now;
    const remainingMins = Math.ceil(remainingMs / (60 * 1000));
    return res.status(423).json({
      message: `Account is temporarily locked due to too many failed attempts. Please try again in ${remainingMins} minute${remainingMins > 1 ? 's' : ''}.`,
      locked: true,
      remainingMinutes: remainingMins,
    });
  }

  // 2. Validate password
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

  if (!user || !ok) {
    if (user) {
      const windowStart = user.failedAttemptWindowStart ? user.failedAttemptWindowStart.getTime() : 0;
      let attempts = user.failedLoginAttempts || 0;
      let stage = user.lockoutStage || 0;

      // If attempts occurred outside the 1-minute window, reset window and start count at 1
      if (!windowStart || now - windowStart > ATTEMPT_WINDOW_MS) {
        attempts = 1;
        user.failedAttemptWindowStart = new Date(now);
      } else {
        attempts += 1;
      }
      user.failedLoginAttempts = attempts;

      // If threshold reached (10 failed attempts within 1 minute)
      if (attempts >= LOCKOUT_THRESHOLD) {
        stage += 1;
        user.lockoutStage = stage;
        const durationMs = getLockoutDurationMs(stage);
        user.lockUntil = new Date(now + durationMs);
        user.failedLoginAttempts = 0;
        user.failedAttemptWindowStart = null;
        await user.save();

        const lockMins = Math.round(durationMs / (60 * 1000));
        return res.status(423).json({
          message: `Too many failed attempts (10 in 1 minute). Your account has been locked for ${lockMins} minutes.`,
          locked: true,
          remainingMinutes: lockMins,
        });
      }

      await user.save();

      const remainingAttempts = LOCKOUT_THRESHOLD - attempts;
      return res.status(401).json({
        message: `Invalid email or password. Warning: ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining before account lockout.`,
      });
    }

    return res.status(401).json({ message: 'Invalid email or password' });
  }

  // 3. Login successful! Reset all lockout counters
  if (user.failedLoginAttempts > 0 || user.lockoutStage > 0 || user.lockUntil) {
    user.failedLoginAttempts = 0;
    user.failedAttemptWindowStart = null;
    user.lockoutStage = 0;
    user.lockUntil = null;
    await user.save();
  }

  sendToken(res, user);
};

export const logout = (req, res) => {
  const { maxAge, ...opts } = cookieOptions; // clearCookie me same options chahiye
  res.clearCookie('token', opts);
  res.json({ message: 'Logged out' });
};

export const me = (req, res) => res.json({ user: publicUser(req.user) });

export const updateProfile = async (req, res) => {
  const { name, email, password, currentPassword, language } = req.body;

  const user = await User.findById(req.user._id).select('+password');

  if (name !== undefined) user.name = name;
  if (language !== undefined) user.language = language;

  if (email !== undefined && email !== user.email) {
    const taken = await User.findOne({ email });
    if (taken) return res.status(409).json({ message: 'This email is already registered' });
    user.email = email;
  }

  if (password !== undefined) {
    const ok = await bcrypt.compare(currentPassword, user.password);
    if (!ok) return res.status(401).json({ message: 'Current password is incorrect' });
    user.password = await bcrypt.hash(password, 12);
  }

  // role yahan kabhi change nahi hota
  try {
    await user.save();
    res.json({ user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'This email is already registered' });
    throw err;
  }
};

export const forgotPassword = async (req, res) => {
  const { email } = req.body;
  // Har soorat me same jawab, taake koi ye na jaan sake ke email registered hai ya nahi
  const generic = { message: 'If this email is registered, a reset link has been sent' };

  const user = await User.findOne({ email });
  if (!user) return res.json(generic);

  const token = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  await User.updateOne(
    { _id: user._id },
    { resetPasswordToken: hashedToken, resetPasswordExpires: new Date(Date.now() + 15 * 60 * 1000) }
  );

  try {
    await sendResetEmail({
      toEmail: user.email,
      toName: user.name,
      resetLink: `${env.clientUrls[0]}/reset-password/${token}`,
    });
  } catch (err) {
    console.error('Reset email failed:', err.message);
  }

  res.json(generic);
};

export const resetPassword = async (req, res) => {
  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  });
  if (!user) return res.status(400).json({ message: 'Reset link is invalid or has expired' });

  const hashed = await bcrypt.hash(req.body.password, 12);
  await User.updateOne(
    { _id: user._id },
    { password: hashed, $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 } }
  );

  res.json({ message: 'Password has been reset. Please log in' });
};