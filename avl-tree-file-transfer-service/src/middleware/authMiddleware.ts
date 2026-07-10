import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { GroupModel } from "../models/Group";
import { AVLTree } from "../lib/avl/AVLTree";
import { FileMetadataModel } from "../models/FileMetadata";

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    username: string;
    email: string;
  };
}

/**
 * Middleware that authenticates request using JWT.
 */
export const authenticateToken = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({ error: "Access token required" });
    return;
  }

  const secret = process.env.JWT_SECRET || "avl_tree_chat_jwt_secret_token_123!";

  jwt.verify(token, secret, (err, decoded) => {
    if (err) {
      res.status(403).json({ error: "Invalid or expired token" });
      return;
    }
    req.user = decoded as { userId: string; username: string; email: string };
    next();
  });
};

/**
 * Helper to authorize that the authenticated user is currently in the specified group.
 * It uses the AVL Tree structure to perform this membership check in O(log N) complexity.
 */
export const authorizeGroupMember = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const groupId = req.body.groupId || req.query.groupId || req.params.groupId;
    if (!groupId) {
      res.status(400).json({ error: "Group ID is required for authorization" });
      return;
    }

    if (!Types.ObjectId.isValid(groupId)) {
      res.status(400).json({ error: "Invalid Group ID format" });
      return;
    }

    const group = await GroupModel.findById(groupId);
    if (!group || !group.isActive) {
      res.status(404).json({ error: "Group not found or has been dissolved" });
      return;
    }

    // Reconstruct the AVL tree from its database state
    const tree = AVLTree.fromDBState(group.treeState);

    // O(log N) height-balanced search for the user node
    const isMember = tree.hasMember(user.userId);
    if (!isMember) {
      res.status(403).json({
        error: "Forbidden: You are not a member of this secure group",
      });
      return;
    }

    next();
  } catch (err: any) {
    res.status(500).json({ error: `Authorization error: ${err.message}` });
  }
};

/**
 * Authorizes a file download by ensuring the user is a current member of the group the file belongs to.
 * Employs AVL Tree search for O(log N) performance.
 */
export const authorizeFileDownload = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const fileId = req.params.fileId || req.params.id;
    if (!fileId) {
      res.status(400).json({ error: "File ID is required" });
      return;
    }

    const file = await FileMetadataModel.findOne({ fileId });
    if (!file) {
      res.status(404).json({ error: "File metadata not found" });
      return;
    }

    const group = await GroupModel.findById(file.groupId);
    if (!group || !group.isActive) {
      res.status(404).json({ error: "Associated group not found or dissolved" });
      return;
    }

    // O(log N) AVL Tree membership verification (Forward Secrecy - must be current member)
    const tree = AVLTree.fromDBState(group.treeState);
    if (!tree.hasMember(user.userId)) {
      res.status(403).json({
        error: "Forbidden: You do not have access to this group's files (Forward Secrecy)",
      });
      return;
    }

    // Historical membership verification (Backward Secrecy - must have been present at upload)
    const wasMember = file.authorizedMembers.some(
      (memberId) => memberId.toString() === user.userId
    );
    if (!wasMember) {
      res.status(403).json({
        error: "Forbidden: You were not a member of the group when this file was shared (Backward Secrecy)",
      });
      return;
    }

    next();
  } catch (err: any) {
    res.status(500).json({ error: `Download authorization error: ${err.message}` });
  }
};
