import { Router } from "express";
import { downloadFile, listFiles } from "../controllers/downloadController";
import { authenticateToken, authorizeFileDownload, authorizeGroupMember } from "../middleware/authMiddleware";

const router = Router();

// List files in group requires JWT authentication and membership validation
router.get("/group/:groupId", authenticateToken, authorizeGroupMember, listFiles);

// Download endpoint requires JWT authentication and that the user is currently in the group
router.get("/:id", authenticateToken, authorizeFileDownload, downloadFile);

export default router;
