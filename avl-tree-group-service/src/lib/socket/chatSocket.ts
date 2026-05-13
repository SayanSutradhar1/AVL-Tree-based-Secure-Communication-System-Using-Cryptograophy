import { Server, Socket } from "socket.io";
import { groupService } from "../../services/groupService";
import { messageService } from "../../services/messageService";
import type {
  GroupJoinPayload,
  GroupLeavePayload,
  MessageSendPayload,
  MessageDecryptPayload,
} from "../../types";

/**
 * Registers all Socket.IO event handlers.
 *
 * Room convention: each group → Socket.IO room `group:<groupId>`.
 *
 * All handlers are async — mutations await DB persistence before broadcasting.
 */
export function initSocketHandlers(io: Server): void {
  io.on("connection", (socket: Socket): void => {
    console.log(`[socket] connected  → ${socket.id}`);

    // ── group:join ───────────────────────────────────────────────────────────
    // Inserts user as a leaf node, rekeys, persists, broadcasts updated tree.
    socket.on("group:join", async (payload: GroupJoinPayload): Promise<void> => {
      try {
        const { groupId, userId } = payload;
        const existing = await groupService.getGroup(groupId);

        if (existing && existing.hasMember(userId)) {
          // Already a member — just subscribe this socket to the room (no tree op)
          socket.join(`group:${groupId}`);
          socket.emit("group:updated", existing.toSnapshot());
          return;
        }

        const group = await groupService.addUser(groupId, userId);
        socket.join(`group:${groupId}`);
        io.to(`group:${groupId}`).emit("group:updated", group.toSnapshot());
        console.log(`[socket] "${userId}" joined group "${groupId}"`);
      } catch (err: unknown) {
        socket.emit("error", { message: (err as Error).message });
      }
    });

    // ── group:leave ──────────────────────────────────────────────────────────
    // Removes user leaf, rebalances, rekeys, persists, broadcasts.
    socket.on("group:leave", async (payload: GroupLeavePayload): Promise<void> => {
      try {
        const { groupId, userId } = payload;
        const { group, dissolved } = await groupService.removeUser(groupId, userId);
        socket.leave(`group:${groupId}`);

        if (dissolved) {
          io.to(`group:${groupId}`).emit("group:dissolved", { groupId });
        } else {
          io.to(`group:${groupId}`).emit("group:updated", group!.toSnapshot());
        }
      } catch (err: unknown) {
        socket.emit("error", { message: (err as Error).message });
      }
    });

    // ── message:send ─────────────────────────────────────────────────────────
    // Encrypts, saves to MongoDB, broadcasts ciphertext to room.
    // Plaintext never leaves the server in broadcast form.
    socket.on("message:send", async (payload: MessageSendPayload): Promise<void> => {
      try {
        const { groupId, userId, message } = payload;

        const group = await groupService.getGroup(groupId);
        if (!group) throw new Error(`Group "${groupId}" not found`);
        if (!group.hasMember(userId)) {
          throw new Error(`User "${userId}" is not a member of this group`);
        }

        // Encrypt with current group master key (root node key)
        const encryptedPayload = await messageService.encrypt(groupId, message);

        // Persist to MongoDB — use returned _id as the canonical messageId
        const saved = await messageService.saveMessage(groupId, userId, encryptedPayload);

        io.to(`group:${groupId}`).emit("message:received", {
          messageId:        saved._id.toString(),
          groupId,
          sender:           userId,
          encryptedPayload,
          keyEpoch:         group.keyEpoch,
          time:             new Date().toLocaleTimeString(),
        });
      } catch (err: unknown) {
        socket.emit("error", { message: (err as Error).message });
      }
    });

    // ── message:decrypt ──────────────────────────────────────────────────────
    // Only group members hold the path to derive the master key.
    // Decrypted text is emitted ONLY to the requesting socket.
    socket.on(
      "message:decrypt",
      async (payload: MessageDecryptPayload): Promise<void> => {
        try {
          const { groupId, userId, messageId, encryptedPayload } = payload;

          const group = await groupService.getGroup(groupId);
          if (!group) throw new Error(`Group "${groupId}" not found`);
          if (!group.hasMember(userId)) {
            throw new Error(
              `Access denied: user "${userId}" does not hold the master key for group "${groupId}"`
            );
          }

          const decryptedText = await messageService.decrypt(groupId, encryptedPayload);

          // Record that this user read the message (fire-and-forget)
          messageService.markAsRead(messageId, userId).catch(() => {/* non-critical */});

          socket.emit("message:decrypted", { messageId, decryptedText });
        } catch (err: unknown) {
          socket.emit("error", { message: (err as Error).message });
        }
      }
    );

    socket.on("disconnect", (): void => {
      console.log(`[socket] disconnected → ${socket.id}`);
    });
  });
}
