import { Request, Response } from "express";
import { groupService } from "../services/groupService";
import { getIO } from "../lib/socket/ioRef";
import { UserModel } from "../models/User";

const handle =
  (fn: (req: Request, res: Response) => Promise<void>) =>
  async (req: Request, res: Response): Promise<void> => {
    try {
      await fn(req, res);
    } catch (err: unknown) {
      res.status(400).json({ error: (err as Error).message });
    }
  };

/** POST /api/groups — Create a new group (new AVLTree instance). */
export const createGroup = handle(async (req, res) => {
  const { name, userId } = req.body as { name?: string; userId?: string };
  const group = await groupService.createGroup(name);
  if (userId) {
    await groupService.addUser(group.id, userId);
  }
  // Fetch updated group snapshot after adding user
  const updatedGroup = await groupService.getGroup(group.id);
  res.status(201).json(updatedGroup!.toSnapshot());
});

/** GET /api/groups — List all active groups. */
export const listGroups = handle(async (_req, res) => {
  res.json(groupService.getAllGroups().map((g) => g.toSnapshot()));
});

/** GET /api/groups/:groupId — Get group snapshot. */
export const getGroup = handle(async (req, res) => {
  const group = await groupService.getGroup(req.params.groupId as string);
  if (!group) {
    res.status(404).json({ error: "Group not found" });
    return;
  }
  res.json(group.toSnapshot());
});

/** DELETE /api/groups/:groupId — Force-delete a group. */
export const deleteGroup = handle(async (req, res) => {
  const groupId = req.params.groupId as string;
  await groupService.deleteGroup(groupId);

  // Notify any connected clients that the group is gone
  getIO()?.to(`group:${groupId}`).emit("group:dissolved", { groupId });

  res.json({ success: true, message: "Group dissolved" });
});

/**
 * POST /api/groups/:groupId/join
 * Body: { userId }
 *
 * Adds the user as a leaf node in the AVL tree, rekeys, and broadcasts
 * `group:updated` to all sockets already in the room so they see the new member.
 */
export const joinGroup = handle(async (req, res) => {
  const { userId } = req.body as { userId: string };
  const groupId = req.params.groupId as string;

  const group = await groupService.addUser(groupId, userId);
  const snap = group.toSnapshot();

  const user = await UserModel.findById(userId);

  // Broadcast to all sockets already in this room (e.g. existing members)
  getIO()?.to(`group:${groupId}`).emit("group:updated", snap);

  // Broadcast a system message to notify users in the chat
  getIO()
    ?.to(`group:${groupId}`)
    .emit("message:received", {
      messageId: `sys-${Date.now()}-${userId}`,
      groupId,
      sender: "System",
      encryptedPayload: { iv: "", encryptedData: "" },
      keyEpoch: group.keyEpoch,
      time: new Date().toLocaleTimeString(),
      plaintext: `${user?.username || "A user"} joined the group`,
      isDecrypting: false,
    });

  res.json(snap);
});

/**
 * POST /api/groups/:groupId/leave
 * Body: { userId }
 */
export const leaveGroup = handle(async (req, res) => {
  const { userId } = req.body as { userId: string };
  const groupId = req.params.groupId as string;

  const { group, dissolved } = await groupService.removeUser(groupId, userId);

  if (dissolved) {
    getIO()?.to(`group:${groupId}`).emit("group:dissolved", { groupId });
    res.json({ success: true, dissolved: true, groupId });
  } else {
    const snap = group!.toSnapshot();
    const user = await UserModel.findById(userId);

    getIO()?.to(`group:${groupId}`).emit("group:updated", snap);
    getIO()
      ?.to(`group:${groupId}`)
      .emit("message:received", {
        messageId: `sys-${Date.now()}-${userId}`,
        groupId,
        sender: "System",
        encryptedPayload: { iv: "", encryptedData: "" },
        keyEpoch: group!.keyEpoch,
        time: new Date().toLocaleTimeString(),
        plaintext: `${user?.username || "A user"} left the group`,
        isDecrypting: false,
      });
    res.json(snap);
  }
});

/** GET /api/groups/:groupId/logs — Audit log. */
export const getGroupLogs = handle(async (req, res) => {
  const group = await groupService.getGroup(req.params.groupId as string);
  if (!group) {
    res.status(404).json({ error: "Group not found" });
    return;
  }
  res.json({ logs: group.getLogs() });
});

/**
 * POST /api/groups/:groupId/rekey
 *
 * Triggers an immediate key tree rotation, saves it, and broadcasts the updated tree.
 */
export const rekeyGroupEndpoint = handle(async (req, res) => {
  const groupId = req.params.groupId as string;
  const group = await groupService.getGroup(groupId);
  if (!group) {
    res.status(404).json({ error: "Group not found" });
    return;
  }

  const updatedGroup = await groupService.rekeyGroup(groupId);
  const snap = updatedGroup.toSnapshot();

  // Broadcast to all sockets already in this room
  getIO()?.to(`group:${groupId}`).emit("group:updated", snap);

  // Send a system message in the chat
  getIO()
    ?.to(`group:${groupId}`)
    .emit("message:received", {
      messageId: `sys-${Date.now()}-rekey`,
      groupId,
      sender: "System",
      encryptedPayload: { iv: "", encryptedData: "" },
      keyEpoch: group.keyEpoch,
      time: new Date().toLocaleTimeString(),
      plaintext: `Secure file transfer completed. Immediate key rotation enforced (Epoch #${group.keyEpoch}).`,
      isDecrypting: false,
    });

  res.json(snap);
});
