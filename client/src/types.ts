// ── Domain Interfaces ──────────────────────────────────────────────────────────

/** Minimal user record stored in context / localStorage. */
export interface UserData {
  userId: string;
  username: string;
  token?: string;
}

/** A group summary object returned by the list / create / join APIs. */
export interface GroupSummary {
  /** Mongoose _id — present on list results */
  _id?: string;
  /** Application-level group ID (also the Mongoose _id stringified) */
  groupId: string;
  name: string;
  members?: string[];
  keyEpoch: number;
  createdAt?: string;
}

/** A single node in the serialised AVL key tree from the API. */
export interface AVLNode {
  nodeId: string;
  isLeaf: boolean;
  /** Present on leaf nodes only */
  userId?: string;
  /** Key preview string (may be masked) */
  key?: string;
  left?: AVLNode;
  right?: AVLNode;
}

/** Full group detail returned by GET /groups/:id */
export interface GroupDetail extends GroupSummary {
  tree?: AVLNode;
  logs?: AuditLogEntry[];
}

/** A single entry in the group audit log. */
export interface AuditLogEntry {
  time: string;
  event: string;
}

/** Real-time group snapshot pushed by the server via Socket.IO. */
export interface GroupSnapshot {
  groupId: string;
  name: string;
  members: string[];
  /** Hex-encoded truncated group key for display */
  groupKey: string;
  keyEpoch: number;
  tree?: AVLNode;
  logs?: AuditLogEntry[];
}

/** A single chat message in the UI (may be encrypted or decrypted). */
export interface ChatMessage {
  messageId: string;
  sender: string;
  encryptedPayload: string;
  keyEpoch: number;
  time: string;
  plaintext: string | null;
  isDecrypting: boolean;
}

// ── API Response Shapes ────────────────────────────────────────────────────────

export interface CreateUserResponse {
  userId: string;
  username: string;
  email: string;
}

export interface GetUserResponse {
  userId: string;
  username: string;
  groups: GroupSummary[];
}

export interface MessagesResponse {
  messages: RawMessage[];
  total: number;
  page: number;
}

export interface RawMessage {
  _id: string;
  sender?: { username: string } | string;
  encryptedPayload: string;
  keyEpoch: number;
  createdAt: string;
}
