import { Router } from "express";
import {
  encryptGroupMessage,
  decryptGroupMessage,
  getGroupMessages,
} from "../controllers/messageController";

/** Message routes — mounted at `/api/groups` */
const router = Router();

router.get( "/:groupId/messages",         getGroupMessages);
router.post("/:groupId/messages/encrypt", encryptGroupMessage);
router.post("/:groupId/messages/decrypt", decryptGroupMessage);

export default router;
