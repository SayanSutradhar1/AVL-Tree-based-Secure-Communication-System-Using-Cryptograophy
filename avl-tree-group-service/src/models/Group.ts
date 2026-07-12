import { Schema, model, Document, Types } from "mongoose";
import { AVLTree, AVLNodeDBState, SerializedNode, LogEntry } from "../lib/avl/AVLTree";
import type { GroupSnapshot } from "../types";

// ─── Interfaces ───────────────────────────────────────────────────────────────

/** Shape of a Group document in MongoDB. */
export interface IGroup {
  name: string;
  /** User ObjectIds currently in the group (always = AVL leaf nodes). */
  members: Types.ObjectId[];
  /**
   * Increments on every rekey. Each Message stores the epoch at encryption
   * time so clients know whether decryption with the current key is possible.
   */
  keyEpoch: number;
  isActive: boolean;
  dissolvedAt?: Date;
  /**
   * Full AVL tree state including 32-byte node keys stored as hex.
   * Allows exact reconstruction of the in-memory tree after a restart.
   */
  treeState: AVLNodeDBState | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IGroupDocument extends IGroup, Document {
  _id: Types.ObjectId;
}

// ─── Schema ───────────────────────────────────────────────────────────────────

const GroupSchema = new Schema<IGroupDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    members: [{ type: Schema.Types.ObjectId, ref: "User" }],
    keyEpoch: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    dissolvedAt: { type: Date },
    treeState: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

GroupSchema.index({ isActive: 1, createdAt: -1 });

export const GroupDoc = model<IGroupDocument>("Group", GroupSchema);

// ─── GroupModel (class-based) ─────────────────────────────────────────────────

/**
 * Class-based model that couples a Mongoose `IGroupDocument` with a live
 * in-memory `AVLTree`.  All mutation methods keep both in sync and persist
 * the updated tree state to MongoDB atomically.
 *
 * ## Design contract
 * - **Every group IS an AVLTree instance** — `this.tree` is the authoritative
 *   key hierarchy for the group.
 * - **Every user IS a leaf node** — `addMember` / `removeMember` delegate to
 *   `AVLTree.insert` / `AVLTree.delete` which enforces the leaf invariant.
 * - **Intermediate nodes are KEKs** — derived bottom-up via HMAC-SHA256.
 * - **Root node key = group/master key** — required to encrypt/decrypt messages.
 */
export class GroupModel {
  /** Mongoose document (persistent state). */
  readonly doc: IGroupDocument;
  /** In-memory AVL key tree (volatile, always synced to `doc.treeState`). */
  readonly tree: AVLTree;

  private pendingSave: Promise<void> | null = null;
  private nextSave: Promise<void> | null = null;

  constructor(doc: IGroupDocument, tree: AVLTree) {
    this.doc = doc;
    this.tree = tree;
  }

  /**
   * Coalesces concurrent save operations into a single write to MongoDB.
   * If a save is already in progress, the next save is queued and will
   * include all mutations made up to the point it starts executing.
   */
  async saveCoalesced(): Promise<void> {
    if (this.pendingSave) {
      if (!this.nextSave) {
        this.nextSave = new Promise<void>((resolve, reject) => {
          this.pendingSave!.then(
            () => {},
            () => {} // Ignore previous save errors to allow subsequent saves
          ).then(async () => {
            this.pendingSave = this.nextSave;
            this.nextSave = null;
            try {
              this.doc.treeState = this.tree.toDBState();
              await this.doc.save();
              resolve();
            } catch (err) {
              reject(err);
            }
          });
        });
      }
      return this.nextSave;
    }

    this.doc.treeState = this.tree.toDBState();
    this.pendingSave = this.doc.save().then(
      () => {
        this.pendingSave = null;
      },
      (err) => {
        this.pendingSave = null;
        throw err;
      }
    );
    return this.pendingSave;
  }

  // ─── Getters ────────────────────────────────────────────────────────────────

  /** MongoDB _id as a plain string (used as groupId everywhere). */
  get id(): string { return this.doc._id.toString(); }

  get name(): string { return this.doc.name; }

  /** Current rekeying epoch counter — increments on every join/leave. */
  get keyEpoch(): number { return this.doc.keyEpoch; }

  get isActive(): boolean { return this.doc.isActive; }

  /**
   * The master/group key = root node's derived key.
   * A user who is NOT a member cannot obtain this key and therefore
   * cannot decrypt any message in the group.
   */
  get groupKey(): Buffer { return this.tree.groupKey; }

  /** Returns the string userId for every current member. */
  get memberIds(): string[] {
    return this.doc.members.map((m) => m.toString());
  }

  /** Checks whether a given userId is a current member of this group. */
  hasMember(userId: string): boolean {
    return this.doc.members.some((m) => m.toString() === userId);
  }

  // ─── Mutations ──────────────────────────────────────────────────────────────

  /**
   * Adds a user as a leaf node in the AVL tree and persists the updated
   * tree state and membership to MongoDB.
   *
   * Triggers a full rekey:
   * 1. New leaf inserted → AVL rotations to rebalance.
   * 2. All leaf keys randomized.
   * 3. Internal KEK keys re-derived bottom-up.
   * 4. Root key (group key) updated → **backward secrecy** enforced.
   *
   * @param userId - MongoDB ObjectId string of the joining user.
   */
  async addMember(userId: string): Promise<void> {
    const oldKeyHex = this.groupKey.toString("hex");
    this.tree.insert(userId);            // inserts leaf + rekeys
    const newKeyHex = this.groupKey.toString("hex");

    this.doc.members.push(new Types.ObjectId(userId));
    this.doc.keyEpoch += 1;
    await this.saveCoalesced();

    // Trigger rekeying on the file transfer service asynchronously
    triggerFileTransferRekey(this.id, oldKeyHex, newKeyHex, this.doc.keyEpoch).catch((err) =>
      console.error(`[GroupModel] Failed to trigger file rekey:`, err)
    );
  }

  /**
   * Removes a user's leaf node from the AVL tree, collapses its parent KEK
   * node, rebalances via AVL rotations, rekeys, and persists to MongoDB.
   *
   * After removal the departed user's key is no longer part of the derivation
   * chain — they cannot compute any future group key (**forward secrecy**).
   *
   * If this was the last member the group is marked as dissolved.
   *
   * @param userId - MongoDB ObjectId string of the leaving user.
   * @returns `{ dissolved }` — `true` when the group has no members left.
   */
  async removeMember(userId: string): Promise<{ dissolved: boolean }> {
    const oldKeyHex = this.groupKey.toString("hex");
    this.tree.delete(userId);            // removes leaf + rekeys
    const newKeyHex = this.groupKey.toString("hex");

    this.doc.members = this.doc.members.filter(
      (m) => m.toString() !== userId
    ) as unknown as Types.DocumentArray<Types.ObjectId>;

    this.doc.keyEpoch += 1;

    if (this.doc.members.length === 0) {
      this.doc.isActive = false;
      this.doc.dissolvedAt = new Date();
      this.doc.treeState = null;
      await this.doc.save();
      return { dissolved: true };
    }

    await this.saveCoalesced();

    // Trigger rekeying on the file transfer service asynchronously
    triggerFileTransferRekey(this.id, oldKeyHex, newKeyHex, this.doc.keyEpoch).catch((err) =>
      console.error(`[GroupModel] Failed to trigger file rekey:`, err)
    );

    return { dissolved: false };
  }

  /**
   * Triggers an immediate key tree rotation (rekeying), randomizing all leaf keys
   * and deriving a new group master key. Syncs key changes to the file transfer service.
   */
  async rekeyGroup(): Promise<void> {
    const oldKeyHex = this.groupKey.toString("hex");
    this.tree.rekey();
    const newKeyHex = this.groupKey.toString("hex");

    this.doc.keyEpoch += 1;
    await this.saveCoalesced();

    // Trigger rekeying on the file transfer service asynchronously
    triggerFileTransferRekey(this.id, oldKeyHex, newKeyHex, this.doc.keyEpoch).catch((err) =>
      console.error(`[GroupModel] Failed to trigger file rekey:`, err)
    );
  }

  /** Marks the group as dissolved without modifying the tree. */
  async dissolve(): Promise<void> {
    this.doc.isActive = false;
    this.doc.dissolvedAt = new Date();
    this.doc.treeState = null;
    await this.doc.save();
  }

  // ─── Serialization ──────────────────────────────────────────────────────────

  /** Returns the display-safe tree snapshot (keys truncated to 8 hex chars). */
  serialize(): SerializedNode | null { return this.tree.serialize(); }

  getLogs(): LogEntry[] { return this.tree.getLogs(); }

  /** Produces the `GroupSnapshot` shape sent to clients over HTTP / Socket.IO. */
  toSnapshot(): GroupSnapshot {
    return {
      groupId: this.id,
      name: this.name,
      createdAt: this.doc.createdAt,
      members: this.memberIds,
      tree: this.serialize(),
      groupKey: this.groupKey.toString("hex"),
      keyEpoch: this.keyEpoch,
      logs: this.getLogs(),
    };
  }

  // ─── Static factories ────────────────────────────────────────────────────────

  /**
   * Reconstructs a `GroupModel` from a MongoDB document by deserializing the
   * stored `treeState` back into a live `AVLTree` (keys fully restored).
   */
  static async fromDoc(doc: IGroupDocument): Promise<GroupModel> {
    const tree = doc.treeState
      ? AVLTree.fromDBState(doc.treeState)
      : new AVLTree();
    return new GroupModel(doc, tree);
  }

  /**
   * Creates a new group: saves the document to MongoDB and returns a
   * `GroupModel` wrapping an empty `AVLTree`.
   */
  static async create(name: string): Promise<GroupModel> {
    const doc = await GroupDoc.create({ name, treeState: null });
    const tree = new AVLTree();
    return new GroupModel(doc, tree);
  }
}

let fileTransferServiceOfflineUntil = 0;

/**
 * Sends a notification to the file transfer service to re-key active upload sessions for a group.
 */
async function triggerFileTransferRekey(
  groupId: string,
  oldGroupKeyHex: string,
  newGroupKeyHex: string,
  newEpoch: number
): Promise<void> {
  const now = Date.now();
  if (now < fileTransferServiceOfflineUntil) {
    return;
  }

  const baseUrl = process.env.FILE_TRANSFER_SERVICE_URL || "http://localhost:5070";
  const url = `${baseUrl}/api/upload/group/${groupId}/rekey`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout ? AbortSignal.timeout(1000) : undefined,
      body: JSON.stringify({ oldGroupKeyHex, newGroupKeyHex, newEpoch }),
    });
    if (!response.ok) {
      const text = await response.text();
      console.warn(`[triggerFileTransferRekey] Failed with status ${response.status}: ${text}`);
    } else {
      console.log(`[triggerFileTransferRekey] File rekeying triggered for group ${groupId}`);
    }
  } catch (err: any) {
    console.error(`[triggerFileTransferRekey] Network error: ${err.message}`);
    // If it's a network error (refused, fetch failed, timeout), trigger 10s cooldown
    if (
      err.code === "ECONNREFUSED" ||
      err.name === "TimeoutError" ||
      err.message.includes("fetch failed") ||
      err.message.includes("refused")
    ) {
      fileTransferServiceOfflineUntil = Date.now() + 10000;
    }
  }
}
