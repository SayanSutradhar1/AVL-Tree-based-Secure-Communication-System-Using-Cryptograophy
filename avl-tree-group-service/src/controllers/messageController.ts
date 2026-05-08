import { Request, Response } from "express";
import { messageService } from "../services/messageService";
import { groupService } from "../services/groupService";
import { EncryptedPayload } from "../lib/crypto/cryptoEngine";

const handle = (fn: (req: Request, res: Response) => Promise<void>) =>
  async (req: Request, res: Response): Promise<void> => {
    try { await fn(req, res); }
    catch (err: unknown) { res.status(400).json({ error: (err as Error).message }); }
  };

/** POST /api/groups/:groupId/messages/encrypt */
export const encryptGroupMessage = handle(async (req, res) => {
  const { message } = req.body as { message: string };
  if (!message) { res.status(400).json({ error: "message is required" }); return; }
  const payload = await messageService.encrypt(req.params.groupId as string, message);
  res.json(payload);
});

/** POST /api/groups/:groupId/messages/decrypt */
export const decryptGroupMessage = handle(async (req, res) => {
  const { payload, userId } = req.body as { payload: EncryptedPayload; userId: string };

  const group = await groupService.getGroup(req.params.groupId as string);
  if (!group) { res.status(404).json({ error: "Group not found" }); return; }
  if (!group.hasMember(userId)) {
    res.status(403).json({
      error: `Access denied: user "${userId}" does not hold the master key for this group`,
    });
    return;
  }

  const decrypted = await messageService.decrypt(req.params.groupId as string, payload);
  res.json({ decrypted });
});

/**
 * GET /api/groups/:groupId/messages?page=1&limit=20
 * Returns paginated message history (ciphertext + metadata).
 */
export const getGroupMessages = handle(async (req, res) => {
  const { groupId } = req.params as { groupId: string };
  const page  = Math.max(1, parseInt(String(req.query.page  ?? 1), 10));
  const limit = Math.min(100, parseInt(String(req.query.limit ?? 20), 10));

  const group = await groupService.getGroup(groupId);
  if (!group) { res.status(404).json({ error: "Group not found" }); return; }

  const messages = await messageService.getGroupMessages(groupId, page, limit);
  res.json({ page, limit, currentEpoch: group.keyEpoch, messages });
});
