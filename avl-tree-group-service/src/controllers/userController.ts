import { Request, Response } from "express";
import { UserModel } from "../models/User";

const handle = (fn: (req: Request, res: Response) => Promise<void>) =>
  async (req: Request, res: Response): Promise<void> => {
    try { await fn(req, res); }
    catch (err: unknown) {
      const msg = (err as Error).message;
      const status = msg.includes("duplicate") || msg.includes("E11000") ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  };

/**
 * POST /api/users
 * Body: { username, email }
 *
 * Creates a user. The returned `_id` is the `userId` used when joining groups.
 * Share the `groupId` (from POST /api/groups) with this user to grant access.
 */
export const createUser = handle(async (req, res) => {
  const { username, email } = req.body as { username: string; email: string };
  const user = await UserModel.create({ username, email });
  res.status(201).json({
    userId:    user._id.toString(),
    username:  user.username,
    email:     user.email,
    groups:    [],
    createdAt: user.createdAt,
  });
});

/**
 * POST /api/users/login
 * Body: { email }
 *
 * Logins an existing user by their email.
 */
export const loginUser = handle(async (req, res) => {
  const { email } = req.body as { email: string };
  const user = await UserModel.findOne({ email }).lean();
  if (!user) { res.status(404).json({ error: "User not found with this email" }); return; }
  res.json({
    userId:    user._id.toString(),
    username:  user.username,
    email:     user.email,
    groups:    user.groups,
    createdAt: user.createdAt,
  });
});

/** GET /api/users — List all users. */
export const listUsers = handle(async (_req, res) => {
  const users = await UserModel.find().select("-__v").lean();
  res.json(users);
});

/** GET /api/users/:userId — Get a single user with their group list. */
export const getUser = handle(async (req, res) => {
  const user = await UserModel.findById(req.params.userId)
    .populate("groups", "name isActive createdAt")
    .select("-__v")
    .lean();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json(user);
});

/** DELETE /api/users/:userId — Delete a user account. */
export const deleteUser = handle(async (req, res) => {
  const user = await UserModel.findByIdAndDelete(req.params.userId);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json({ success: true, message: `User "${user.username}" deleted` });
});
