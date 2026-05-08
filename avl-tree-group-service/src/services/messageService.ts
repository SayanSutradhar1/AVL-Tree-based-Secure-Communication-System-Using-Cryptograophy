import {
  encryptMessage,
  decryptMessage,
  EncryptedPayload,
} from "../lib/crypto/cryptoEngine";
import { groupService } from "./groupService";
import { MessageModel, IMessageDocument } from "../models/Message";
import { Types } from "mongoose";

/**
 * Handles all message-level operations:
 * encryption, decryption, persistence, and retrieval.
 *
 * Cryptographic operations use the **current group key** (root node's derived
 * key). The `keyEpoch` stored on each `Message` document lets clients detect
 * epoch mismatches before attempting decryption.
 */
class MessageService {
  // ─── Encrypt ──────────────────────────────────────────────────────────────

  /**
   * Encrypts a plaintext string with the group's current master key (AES-256-CBC).
   * Does NOT persist to DB — call `saveMessage()` separately.
   */
  async encrypt(groupId: string, message: string): Promise<EncryptedPayload> {
    const group = await groupService.getGroup(groupId);
    if (!group) throw new Error(`Group "${groupId}" not found`);
    return encryptMessage(message, group.groupKey);
  }

  // ─── Save ─────────────────────────────────────────────────────────────────

  /**
   * Persists an encrypted message to MongoDB.
   *
   * @param groupId  - Group UUID.
   * @param senderId - MongoDB ObjectId string of the sender.
   * @param payload  - `{ iv, encryptedData }` produced by `encrypt()`.
   * @returns The saved `IMessageDocument` (use `_id.toString()` as messageId).
   */
  async saveMessage(
    groupId: string,
    senderId: string,
    payload: EncryptedPayload
  ): Promise<IMessageDocument> {
    const group = await groupService.getGroup(groupId);
    if (!group) throw new Error(`Group "${groupId}" not found`);

    return MessageModel.create({
      groupId: new Types.ObjectId(groupId),
      sender:  new Types.ObjectId(senderId),
      encryptedPayload: payload,
      keyEpoch: group.keyEpoch,
    });
  }

  // ─── Decrypt ──────────────────────────────────────────────────────────────

  /**
   * Decrypts an `EncryptedPayload` using the group's **current** master key.
   *
   * Fails if the group has been rekeyed since the message was encrypted
   * (different `keyEpoch`) — this is correct and enforces forward secrecy.
   */
  async decrypt(
    groupId: string,
    payload: EncryptedPayload
  ): Promise<string> {
    const group = await groupService.getGroup(groupId);
    if (!group) throw new Error(`Group "${groupId}" not found`);
    try {
      return decryptMessage(payload, group.groupKey);
    } catch (err: any) {
      throw new Error("Cannot decrypt message from a different key epoch (forward/backward secrecy enforced).");
    }
  }

  // ─── Mark as read ─────────────────────────────────────────────────────────

  /**
   * Records that a user has decrypted a message (idempotent via `$addToSet`).
   *
   * @param messageId - MongoDB _id of the message.
   * @param userId    - MongoDB _id of the reader.
   */
  async markAsRead(messageId: string, userId: string): Promise<void> {
    await MessageModel.findByIdAndUpdate(messageId, {
      $addToSet: { readBy: new Types.ObjectId(userId) },
    });
  }

  // ─── History ──────────────────────────────────────────────────────────────

  /**
   * Returns a paginated list of messages for a group, newest first.
   *
   * @param groupId - Group UUID.
   * @param page    - 1-based page number (default: 1).
   * @param limit   - Messages per page (default: 20, max: 100).
   */
  async getGroupMessages(
    groupId: string,
    page = 1,
    limit = 20
  ): Promise<IMessageDocument[]> {
    const safeLimit = Math.min(limit, 100);
    const skip = (page - 1) * safeLimit;

    return MessageModel.find({ groupId: new Types.ObjectId(groupId) })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate("sender", "username email")
      .lean<IMessageDocument[]>();
  }
}

export const messageService = new MessageService();
