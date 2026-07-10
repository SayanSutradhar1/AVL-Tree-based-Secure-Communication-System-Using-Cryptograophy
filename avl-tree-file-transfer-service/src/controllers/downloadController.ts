import { Response } from "express";
import { Types } from "mongoose";
import { AuthRequest } from "../middleware/authMiddleware";
import downloadService from "../services/downloadService";
import FileMetadataModel from "../models/FileMetadata";

/**
 * GET /download/:id
 */
export const downloadFile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const fileId = req.params.id;
    if (!fileId) {
      res.status(400).json({ error: "Missing file ID parameter" });
      return;
    }

    const rangeHeader = req.headers.range;
    await downloadService.streamFile(fileId, rangeHeader, res);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /download/group/:groupId
 */
export const listFiles = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    if (!groupId) {
      res.status(400).json({ error: "Missing groupId parameter" });
      return;
    }

    const userId = req.user?.userId;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Only return files that the requesting user was authorized to see at upload time (Backward Secrecy)
    const files = await FileMetadataModel.find({
      groupId,
      authorizedMembers: new Types.ObjectId(userId),
    })
      .select("-filePath -__v")
      .sort({ createdAt: -1 });

    res.status(200).json(files);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};
