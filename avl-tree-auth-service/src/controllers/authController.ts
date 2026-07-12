import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { UserModel } from "../models/User";
import { AuthRequest } from "../middleware/authMiddleware";
import { sendOtpEmail } from "../utils/mailService";

const JWT_SECRET = process.env.JWT_SECRET || "avl_tree_chat_jwt_secret_token_123!";

const generateToken = (payload: { userId: string; username: string; email: string }) => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password } = req.body as {
      username?: string;
      email?: string;
      password?: string;
    };

    if (!username || !email || !password) {
      res.status(400).json({ error: "Username, email, and password are required" });
      return;
    }

    // Delete any unverified duplicate records so registration can be retried
    await UserModel.deleteMany({ email: email.toLowerCase(), verified: false });
    await UserModel.deleteMany({ username: username.trim(), verified: false });

    // Now check for verified duplicates
    const existingEmail = await UserModel.findOne({ email: email.toLowerCase(), verified: true });
    if (existingEmail) {
      res.status(409).json({ error: "Email is already registered" });
      return;
    }

    const existingUsername = await UserModel.findOne({ username: username.trim(), verified: true });
    if (existingUsername) {
      res.status(409).json({ error: "Username is already taken" });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Generate 6-digit numeric OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    const newUser = await UserModel.create({
      username: username.trim(),
      email: email.toLowerCase(),
      password: hashedPassword,
      groups: [],
      verified: false,
      otp,
      otpExpires,
    });

    // Send the OTP via nodemailer
    try {
      await sendOtpEmail(newUser.email, newUser.username, otp);
    } catch (mailErr) {
      console.error("[MAIL SERVICE ERROR]", mailErr);
      // We don't fail registration if mail fails to send (especially during tests/dev)
    }

    res.status(201).json({
      message: "OTP sent to email",
      userId: newUser._id.toString(),
      email: newUser.email,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId, otp } = req.body as {
      userId?: string;
      otp?: string;
    };

    if (!userId || !otp) {
      res.status(400).json({ error: "userId and otp are required" });
      return;
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (user.verified) {
      res.status(400).json({ error: "Account is already verified" });
      return;
    }

    if (!user.otp || !user.otpExpires) {
      res.status(400).json({ error: "No active verification request found" });
      return;
    }

    // Check expiration
    if (new Date() > user.otpExpires) {
      res.status(400).json({ error: "OTP has expired. Please register again." });
      return;
    }

    // Validate OTP
    if (user.otp !== otp.trim()) {
      res.status(400).json({ error: "Invalid verification code" });
      return;
    }

    // Set as verified
    user.verified = true;
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    const payload = {
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
    };

    const token = generateToken(payload);

    res.json({
      token,
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const revokeRegistration = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.body as { userId?: string };

    if (!userId) {
      res.status(400).json({ error: "userId is required" });
      return;
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (user.verified) {
      res.status(400).json({ error: "Cannot revoke a verified account" });
      return;
    }

    // Delete the unverified user document
    await UserModel.deleteOne({ _id: user._id });

    res.json({ message: "Registration revoked successfully" });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const user = await UserModel.findOne({ email: email.toLowerCase() });
    if (!user || !user.password) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // Check verification status
    if (!user.verified) {
      res.status(403).json({ 
        error: "Please verify your account first", 
        verified: false,
        userId: user._id.toString() 
      });
      return;
    }

    const payload = {
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
    };

    const token = generateToken(payload);

    res.json({
      token,
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const verify = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    res.json({
      valid: true,
      user: req.user,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
};
