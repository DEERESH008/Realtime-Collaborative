import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import sendEmail from '../utils/sendEmail.js';
import { OAuth2Client } from 'google-auth-library';

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);


const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

const generateOtpCode = () => {
  return crypto.randomInt(100000, 999999).toString();
};

const sendOtpEmail = async (email, name, otp) => {
  await sendEmail({
    to: email,
    subject: 'Verify your LIVE-CARD account (6-Digit OTP)',
    html: `
      <div style="font-family: sans-serif; max-width: 460px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #1b4332; margin-top: 0;">Welcome to LIVE-CARD, ${name}!</h2>
        <p style="color: #334155;">Use the verification code below to activate your workspace account. It expires in <strong>10 minutes</strong>.</p>
        <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; text-align: center; padding: 14px; background: #f0fdf4; color: #166534; border-radius: 8px; margin: 18px 0;">
          ${otp}
        </div>
        <p style="font-size: 12px; color: #64748b;">If you didn't request this code, you can safely ignore this email.</p>
      </div>
    `,
  });
};

// @desc    Register user & send 6-digit OTP email
// @route   POST /api/auth/register
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Please fill in all fields' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });

    // If already verified, block duplicate signup
    if (existingUser && existingUser.isVerified) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    const otp = generateOtpCode();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    if (existingUser && !existingUser.isVerified) {
      // Refresh unverified account with new password & OTP
      existingUser.name = name;
      existingUser.password = password;
      existingUser.otp = otp;
      existingUser.otpExpires = otpExpires;
      await existingUser.save();
    } else {
      await User.create({
        name,
        email: normalizedEmail,
        password,
        isVerified: false,
        otp,
        otpExpires,
      });
    }

    await sendOtpEmail(normalizedEmail, name, otp);

    res.status(201).json({
      requiresVerification: true,
      email: normalizedEmail,
      message: 'Verification OTP sent to your email',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Verify 6-digit OTP and issue JWT
// @route   POST /api/auth/verify-otp
export const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Account is already verified. Please log in.' });
    }

    if (!user.otp || user.otp !== otp.trim() || user.otpExpires < new Date()) {
      return res.status(400).json({ message: 'Invalid or expired OTP code' });
    }

    user.isVerified = true;
    user.otp = null;
    user.otpExpires = null;
    await user.save();

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Resend 6-digit OTP to unverified user
// @route   POST /api/auth/resend-otp
export const resendOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Account is already verified' });
    }

    const otp = generateOtpCode();
    user.otp = otp;
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    await sendOtpEmail(user.email, user.name, otp);

    res.json({ message: 'New OTP sent to your email' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase().trim() });

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Account created via Google OAuth without a password
    if (!user.password && user.googleId) {
      return res.status(400).json({
        message: 'This account uses Google Sign-In. Please click "Continue with Google".',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Block login until email OTP is verified
    if (!user.isVerified) {
      return res.status(403).json({
        requiresVerification: true,
        email: user.email,
        message: 'Please verify your email with the 6-digit OTP first.',
      });
    }

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Authenticate or register user via Google OAuth ID token
// @route   POST /api/auth/google

export const googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ message: 'Google credential token is required' });
    }

    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const { sub: googleId, email, name } = ticket.getPayload();
    const normalizedEmail = email.toLowerCase().trim();
    const displayName = name || normalizedEmail.split('@')[0];

    let user = await User.findOne({ email: normalizedEmail });

    if (user) {
      if (!user.googleId) user.googleId = googleId;
      if (!user.isVerified) {
        user.isVerified = true;
        user.otp = null;
        user.otpExpires = null;
      }
      await user.save();
    } else {
      user = await User.create({
        name: displayName,
        email: normalizedEmail,
        googleId,
        isVerified: true,
      });
    }

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    console.error('Google Auth Error:', error.message);
    res.status(401).json({ message: error.message || 'Google authentication failed' });
  }
};


// @desc    Update logged-in user's display name
// @route   PUT /api/auth/profile
export const updateUserProfile = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Name is required' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.name = name.trim();
    await user.save();

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


