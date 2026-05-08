import { Router } from "express";
import {
  createGroup,
  listGroups,
  getGroup,
  deleteGroup,
  joinGroup,
  leaveGroup,
  getGroupLogs,
} from "../controllers/groupController";

/**
 * Group routes — mounted at `/api/groups`
 *
 * POST   /               → createGroup
 * GET    /               → listGroups
 * GET    /:groupId        → getGroup
 * DELETE /:groupId        → deleteGroup
 * POST   /:groupId/join   → joinGroup
 * POST   /:groupId/leave  → leaveGroup
 * GET    /:groupId/logs   → getGroupLogs
 */
const router = Router();

router.post("/", createGroup);
router.get("/", listGroups);
router.get("/:groupId", getGroup);
router.delete("/:groupId", deleteGroup);
router.post("/:groupId/join", joinGroup);
router.post("/:groupId/leave", leaveGroup);
router.get("/:groupId/logs", getGroupLogs);

export default router;
