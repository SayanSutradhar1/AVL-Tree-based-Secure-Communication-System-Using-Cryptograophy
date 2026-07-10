import { Router } from "express";
import {
  createGroup,
  listGroups,
  getGroup,
  deleteGroup,
  joinGroup,
  leaveGroup,
  getGroupLogs,
  rekeyGroupEndpoint,
} from "../controllers/groupController";

/**
 * Group routes — mounted at `/api/groups`
 */
const router = Router();

router.post("/", createGroup);
router.get("/", listGroups);
router.get("/:groupId", getGroup);
router.delete("/:groupId", deleteGroup);
router.post("/:groupId/join", joinGroup);
router.post("/:groupId/leave", leaveGroup);
router.get("/:groupId/logs", getGroupLogs);
router.post("/:groupId/rekey", rekeyGroupEndpoint);

export default router;
