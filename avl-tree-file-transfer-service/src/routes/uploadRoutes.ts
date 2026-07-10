import { Router } from "express";
import {
  initUpload,
  uploadChunk,
  completeUpload,
  getUploadStatus,
  cancelUpload,
  rekeyGroupFiles,
} from "../controllers/uploadController";
import { authenticateToken, authorizeGroupMember } from "../middleware/authMiddleware";

const router = Router();

// Init upload requires authentication and that the user is a member of the group
router.post("/init", authenticateToken, authorizeGroupMember, initUpload);

// Chunk upload requires JWT authentication. Session validation is done inside the controller.
router.post("/chunk", authenticateToken, uploadChunk);

// Complete upload requires JWT authentication.
router.post("/complete", authenticateToken, completeUpload);

// Status and cancel require JWT authentication.
router.get("/status/:id", authenticateToken, getUploadStatus);
router.delete("/:id", authenticateToken, cancelUpload);

// Group rekeying endpoint (called internally by group service during join/leave events)
router.post("/group/:groupId/rekey", rekeyGroupFiles);

export default router;
