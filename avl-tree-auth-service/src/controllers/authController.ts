import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { UserModel } from "../models/User";
import { AuthRequest } from "../middleware/authMiddleware";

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

    const existingEmail = await UserModel.findOne({ email });
    if (existingEmail) {
      res.status(409).json({ error: "Email is already registered" });
      return;
    }

    const existingUsername = await UserModel.findOne({ username });
    if (existingUsername) {
      res.status(409).json({ error: "Username is already taken" });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await UserModel.create({
      username,
      email,
      password: hashedPassword,
      groups: [],
    });

    const payload = {
      userId: newUser._id.toString(),
      username: newUser.username,
      email: newUser.email,
    };

    const token = generateToken(payload);

    res.status(201).json({
      token,
      userId: newUser._id.toString(),
      username: newUser.username,
      email: newUser.email,
    });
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

    const user = await UserModel.findOne({ email });
    if (!user || !user.password) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid email or password" });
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
