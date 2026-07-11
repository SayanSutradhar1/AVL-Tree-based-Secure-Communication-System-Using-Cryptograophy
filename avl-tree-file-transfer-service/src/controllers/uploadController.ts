import { Request, Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import uploadService from "../services/uploadService";
import mergeService from "../services/mergeService";

/**
 * POST /upload/init
 * Body: { groupId, filename, size, totalChunks, chunkSize, finalChecksum }
 */
export const initUpload = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const ownerId = req.user?.userId;
    if (!ownerId) {
      res.status(401).json({ error: "Unauthorized: Missing owner context" });
      return;
    }

    const { groupId, filename, size, totalChunks, chunkSize, finalChecksum, clientPublicKey } = req.body;

    // Simple Request Validation
    if (!groupId || !filename || size === undefined || totalChunks === undefined || chunkSize === undefined || !finalChecksum) {
      res.status(400).json({ error: "Missing required parameters in body" });
      return;
    }

    if (typeof size !== "number" || size <= 0) {
      res.status(400).json({ error: "File size must be a positive number" });
      return;
    }

    if (typeof totalChunks !== "number" || totalChunks <= 0) {
      res.status(400).json({ error: "Total chunks must be a positive number" });
      return;
    }

    if (typeof chunkSize !== "number" || chunkSize <= 0) {
      res.status(400).json({ error: "Chunk size must be a positive number" });
      return;
    }

    const session = await uploadService.initializeSession({
      groupId,
      ownerId,
      filename,
      size,
      totalChunks,
      chunkSize,
      finalChecksum,
      clientPublicKey,
    });

    res.status(201).json({
      message: "Upload session initialized",
      uploadId: session.uploadId,
      filename: session.filename,
      totalChunks: session.totalChunks,
      chunkSize: session.chunkSize,
      status: session.status,
      serverPublicKey: session.serverPublicKey,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * POST /upload/chunk
 * Query Params: uploadId, chunkIndex, chunkChecksum, encryptedChunkKey, chunkIv, chunkTag, chunkHmac, chunkSignature
 * Body: Raw encrypted chunk bytes (application/octet-stream)
 */
export const uploadChunk = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      uploadId,
      chunkIndex: chunkIndexStr,
      chunkChecksum,
      encryptedChunkKey,
      chunkIv,
      chunkTag,
      chunkHmac,
      chunkSignature,
    } = req.query;

    if (!uploadId || !chunkIndexStr || !chunkChecksum) {
      res.status(400).json({
        error: "Missing required query parameters: uploadId, chunkIndex, chunkChecksum",
      });
      return;
    }

    const chunkIndex = parseInt(chunkIndexStr as string, 10);
    if (isNaN(chunkIndex) || chunkIndex < 0) {
      res.status(400).json({ error: "chunkIndex must be a non-negative integer" });
      return;
    }

    if (typeof chunkChecksum !== "string" || chunkChecksum.length !== 64) {
      res.status(400).json({ error: "chunkChecksum must be a valid 64-character SHA-256 hex string" });
      return;
    }

    // Call service to process stream.
    // Pass req (which is a Readable stream) directly along with security parameters.
    const result = await uploadService.uploadChunk(
      uploadId as string,
      chunkIndex,
      chunkChecksum as string,
      req,
      encryptedChunkKey as string,
      chunkIv as string,
      chunkTag as string,
      chunkHmac as string,
      chunkSignature as string
    );

    res.status(200).json({
      message: `Chunk ${chunkIndex} uploaded and verified successfully`,
      status: result.status,
      uploadedChunks: result.uploadedChunks,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * POST /upload/complete
 * Body: { uploadId }
 */
export const completeUpload = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { uploadId } = req.body;
    if (!uploadId) {
      res.status(400).json({ error: "Missing uploadId in request body" });
      return;
    }

    const fileMetadata = await mergeService.mergeFile(uploadId);

    res.status(200).json({
      message: "File merged and verified successfully",
      fileId: fileMetadata.fileId,
      filename: fileMetadata.filename,
      size: fileMetadata.size,
      checksum: fileMetadata.finalChecksum,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /upload/status/:id
 */
export const getUploadStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const uploadId = req.params.id;
    if (!uploadId) {
      res.status(400).json({ error: "Missing uploadId in URL parameter" });
      return;
    }

    const status = await uploadService.getSessionStatus(uploadId);
    res.status(200).json(status);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
};

/**
 * DELETE /upload/:id
 */
export const cancelUpload = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const uploadId = req.params.id;
    if (!uploadId) {
      res.status(400).json({ error: "Missing uploadId in URL parameter" });
      return;
    }

    await uploadService.deleteSession(uploadId);
    res.status(200).json({ message: `Upload session ${uploadId} cancelled and temporary files deleted` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * POST /upload/group/:groupId/rekey
 */
export const rekeyGroupFiles = async (req: Request, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    const { oldGroupKeyHex, newGroupKeyHex, newEpoch } = req.body;

    if (!groupId || !oldGroupKeyHex || !newGroupKeyHex || newEpoch === undefined) {
      res.status(400).json({ error: "Missing parameters: groupId, oldGroupKeyHex, newGroupKeyHex, newEpoch" });
      return;
    }

    const oldKey = Buffer.from(oldGroupKeyHex, "hex");
    const newKey = Buffer.from(newGroupKeyHex, "hex");

    await uploadService.rekeyGroupFiles(groupId, oldKey, newKey, newEpoch);

    res.status(200).json({ message: `Re-keying completed for active upload sessions in group ${groupId}` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};
