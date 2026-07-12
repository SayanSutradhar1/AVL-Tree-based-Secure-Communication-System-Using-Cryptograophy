import { GroupModel, GroupDoc } from "../models/Group";
import { UserModel } from "../models/User";

/**
 * Singleton service managing all active groups.
 *
 * ## Caching strategy
 * An in-memory `Map<groupId, GroupModel>` acts as a write-through cache.
 * Every mutation is persisted to MongoDB immediately via `GroupModel` methods.
 * On server start `initialize()` hydrates the cache from all active DB records,
 * restoring exact AVL tree state (including keys) via `AVLTree.fromDBState()`.
 *
 * ## Key invariants enforced here
 * - A group IS an AVLTree instance (`GroupModel.tree`)
 * - A user IS a leaf node (`GroupModel.addMember` → `AVLTree.insert`)
 * - The master/group key is `GroupModel.groupKey` (= root node key)
 */
class GroupService {
  /** In-memory write-through cache: groupId → GroupModel. */
  private cache = new Map<string, GroupModel>();
  /** Serialization locks per group to prevent parallel DB save operations. */
  private locks = new Map<string, Promise<any>>();

  /**
   * Runs an operation on a group with a serialized lock to prevent ParallelSaveErrors.
   */
  private async runSerialized<T>(groupId: string, op: () => Promise<T>): Promise<T> {
    const currentLock = this.locks.get(groupId) || Promise.resolve();

    const nextLock = currentLock.then(async () => {
      return op();
    });

    const mapPromise = nextLock.then(
      () => {
        if (this.locks.get(groupId) === mapPromise) {
          this.locks.delete(groupId);
        }
      },
      () => {
        if (this.locks.get(groupId) === mapPromise) {
          this.locks.delete(groupId);
        }
      }
    );

    this.locks.set(groupId, mapPromise);

    return nextLock;
  }

  // ─── Initialization ─────────────────────────────────────────────────────────

  /**
   * Loads all active groups from MongoDB and reconstructs their AVL trees.
   * Must be called once at server startup before handling any requests.
   *
   * Time complexity: O(n · k log k) where n = number of active groups,
   * k = average members per group (from tree reconstruction).
   */
  async initialize(): Promise<void> {
    const docs = await GroupDoc.find({ isActive: true });

    for (const doc of docs) {
      const model = await GroupModel.fromDoc(doc);
      this.cache.set(model.id, model);
    }

    console.log(`[GroupService] Loaded ${this.cache.size} active group(s) from DB`);
  }

  // ─── Create ─────────────────────────────────────────────────────────────────

  /**
   * Creates a new empty group, persists it to MongoDB, and adds it to the cache.
   *
   * @param name - Display name. Auto-generated if omitted.
   * @returns The new `GroupModel` wrapping an empty `AVLTree`.
   */
  async createGroup(name?: string): Promise<GroupModel> {
    const displayName = name?.trim() || `Group-${Date.now()}`;
    const model = await GroupModel.create(displayName);
    this.cache.set(model.id, model);
    return model;
  }

  // ─── Read ───────────────────────────────────────────────────────────────────

  /**
   * Returns the cached `GroupModel`, or queries MongoDB on cache miss.
   * Returns `null` if the group does not exist or is dissolved.
   */
  async getGroup(groupId: string): Promise<GroupModel | null> {
    const cached = this.cache.get(groupId);
    if (cached) return cached;

    const doc = await GroupDoc.findById(groupId);
    if (!doc || !doc.isActive) return null;

    const model = await GroupModel.fromDoc(doc);
    this.cache.set(model.id, model);
    return model;
  }

  /** Returns all active groups currently in the cache. */
  getAllGroups(): GroupModel[] {
    return Array.from(this.cache.values());
  }

  // ─── Join ───────────────────────────────────────────────────────────────────

  /**
   * Adds a user to a group as a leaf node in the AVL tree.
   *
   * Flow:
   * 1. Validate group exists and user is registered.
   * 2. Delegate to `GroupModel.addMember()` → inserts leaf, rekeys, saves.
   * 3. Update `User.groups` in MongoDB.
   *
   * @throws If group / user not found, or user already in group.
   */
  async addUser(groupId: string, userId: string): Promise<GroupModel> {
    const user = await UserModel.findById(userId);
    if (!user) throw new Error(`User "${userId}" not found`);

    const group = await this.runSerialized(groupId, async () => {
      const g = await this.requireGroup(groupId);

      if (g.hasMember(userId)) {
        return g; // Idempotent fallback for React StrictMode double mounts
      }

      try {
        await g.addMember(userId);
      } catch (err: any) {
        if (err.message && (err.message.includes("already in") || err.message.includes("already exists"))) {
          return g; // Ignore race conditions where they were added in the meantime
        }
        throw err;
      }

      return g;
    });

    // Keep User.groups in sync outside the serialization lock
    await UserModel.findByIdAndUpdate(userId, {
      $addToSet: { groups: group.doc._id },
    });

    return group;
  }

  // ─── Leave ──────────────────────────────────────────────────────────────────

  /**
   * Removes a user's leaf node from the AVL tree, collapses its parent KEK
   * node, rebalances, rekeys, and persists. Auto-dissolves the group when
   * the last member leaves.
   *
   * @returns `{ group, dissolved }` — `group` is `null` when dissolved.
   * @throws If group / user not found, or user is not a member.
   */
  async removeUser(
    groupId: string,
    userId: string
  ): Promise<{ group: GroupModel | null; dissolved: boolean }> {
    const group = await this.getGroup(groupId);
    if (!group) throw new Error(`Group "${groupId}" not found`);
    if (!group.hasMember(userId)) {
      throw new Error(`User "${userId}" is not a member of "${group.name}"`);
    }

    const result = await this.runSerialized(groupId, async () => {
      const g = await this.requireGroup(groupId);
      if (!g.hasMember(userId)) {
        return { group: g, dissolved: false }; // Already removed in concurrent request
      }

      const { dissolved } = await g.removeMember(userId);

      if (dissolved) {
        this.cache.delete(groupId);
        return { group: null, dissolved: true };
      }

      return { group: g, dissolved: false };
    });

    // Keep User.groups in sync outside the serialization lock
    await UserModel.findByIdAndUpdate(userId, {
      $pull: { groups: group.doc._id },
    });

    return result;
  }

  // ─── Rekey ──────────────────────────────────────────────────────────────────

  /**
   * Triggers an immediate key tree rotation (rekeying) for the group.
   */
  async rekeyGroup(groupId: string): Promise<GroupModel> {
    return this.runSerialized(groupId, async () => {
      const group = await this.requireGroup(groupId);
      await group.rekeyGroup();
      return group;
    });
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────

  /**
   * Force-dissolves a group regardless of membership.
   * Marks the document inactive in MongoDB and removes it from the cache.
   */
  async deleteGroup(groupId: string): Promise<void> {
    return this.runSerialized(groupId, async () => {
      const group = await this.requireGroup(groupId);
      await group.dissolve();
      this.cache.delete(groupId);
    });
  }

  // ─── Private ────────────────────────────────────────────────────────────────

  private async requireGroup(groupId: string): Promise<GroupModel> {
    const group = await this.getGroup(groupId);
    if (!group) throw new Error(`Group "${groupId}" not found`);
    return group;
  }
}

/** Singleton — injected into controllers and socket handlers. */
export const groupService = new GroupService();
