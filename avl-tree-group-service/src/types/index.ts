import { EncryptedPayload } from "../lib/crypto/cryptoEngine";

// ─── Group ────────────────────────────────────────────────────────────────────

/** Serialized snapshot of a group sent to the client over HTTP or Socket.IO. */
export interface GroupSnapshot {
  groupId: string;
  name: string;
  createdAt: Date;
  members: string[];
  tree: unknown;
  groupKey: string;   // first 16 hex chars (display only)
  keyEpoch: number;   // increments on every rekey; used to check message decryptability
  logs: LogEntry[];
}

/** A single audit log entry. */
export interface LogEntry {
  time: string;
  event: string;
}

// ─── Messages ─────────────────────────────────────────────────────────────────

/** A message after encryption, ready to be broadcast to the group room. */
export interface ReceivedMessage {
  messageId: string;
  groupId: string;
  sender: string;
  encryptedPayload: EncryptedPayload;
  time: string;
}

// ─── Socket event payloads (Client → Server) ─────────────────────────────────

export interface GroupJoinPayload {
  groupId: string;
  userId: string;
}

export interface GroupLeavePayload {
  groupId: string;
  userId: string;
}

export interface MessageSendPayload {
  groupId: string;
  userId: string;
  message: string;
}

export interface MessageDecryptPayload {
  groupId: string;
  userId: string;       // must be a current group member to obtain the master key
  messageId: string;
  encryptedPayload: EncryptedPayload;
}
