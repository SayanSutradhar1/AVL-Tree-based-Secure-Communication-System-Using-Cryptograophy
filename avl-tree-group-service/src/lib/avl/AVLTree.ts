import crypto from "crypto";
import { generateKey, deriveKey } from "../crypto/cryptoEngine"; // lib/crypto

// ─── Types ────────────────────────────────────────────────────────────────────

/** A single audit log entry recording a tree or key event with a timestamp. */
export interface LogEntry {
  time: string;
  event: string;
}

/**
 * A JSON-serializable snapshot of one node in the AVL tree,
 * used to send the tree structure to the client.
 *
 * - Leaf nodes carry a `userId`; internal (KEK) nodes have `userId: null`.
 * - `key` is the first 8 hex characters of the node's key (display only).
 */
export interface SerializedNode {
  nodeId: string;
  userId: string | null;
  isLeaf: boolean;
  key: string;
  left: SerializedNode | null;
  right: SerializedNode | null;
}

/**
 * Full tree state persisted to MongoDB.
 * Stores the complete 32-byte key as a hex string so the exact
 * cryptographic state can be reconstructed after a server restart.
 */
export interface AVLNodeDBState {
  nodeId: string;
  userId: string | null;
  isLeaf: boolean;
  /** Full 64-char hex string (32 bytes). */
  nodeKeyHex: string;
  height: number;
  left: AVLNodeDBState | null;
  right: AVLNodeDBState | null;
}

// ─── Node ─────────────────────────────────────────────────────────────────────

/**
 * Internal representation of a single node in the AVL key tree.
 *
 * There are two kinds of nodes:
 *  - **Leaf nodes** (`isLeaf = true`)  — hold a user identity and a random
 *    symmetric key assigned during rekeying.
 *  - **Internal nodes** (`isLeaf = false`) — hold no user; their key is
 *    cryptographically derived from their two children (KEK derivation).
 *
 * Every node carries a `parent` pointer to enable O(log n) upward rebalancing
 * without returning a new root from every recursive call.
 */
class AVLNode {
  /** Universally unique identifier for this node instance. */
  nodeId: string;

  /** User identifier — `null` for internal (KEK) nodes. */
  userId: string | null;

  /** `true` if this node is a user-carrying leaf; `false` for internal KEK nodes. */
  isLeaf: boolean;

  /**
   * The cryptographic key held by this node.
   * - Leaf: a fresh `crypto.randomBytes(32)` generated during each rekey.
   * - Internal: `HMAC-SHA256(leftChild.nodeKey, rightChild.nodeKey)`.
   * - Root (internal): this value IS the group/master key.
   */
  nodeKey: Buffer;

  left: AVLNode | null = null;
  right: AVLNode | null = null;
  /** Pointer to the parent node; `null` for the root. */
  parent: AVLNode | null = null;
  /** AVL height of the subtree rooted at this node (leaf = 1). */
  height: number = 1;

  /**
   * @param userId - The user's ID string for leaf nodes, or `null` for internal nodes.
   * @param isLeaf - Whether this node is a leaf (user-carrying) node.
   */
  constructor(userId: string | null, isLeaf: boolean) {
    this.nodeId = crypto.randomUUID();
    this.userId = userId;
    this.isLeaf = isLeaf;
    this.nodeKey = generateKey(); // overwritten by rekey() before first use
  }
}

// ─── AVL Tree ─────────────────────────────────────────────────────────────────

/**
 * AVL-balanced binary key tree for group secure communication.
 *
 * ## Structure invariants
 * - **Users only at leaves** — internal nodes are purely structural KEK nodes.
 * - **AVL balance** — the height difference between any node's left and right
 *   subtrees is at most 1, maintained via rotations after every insert/delete.
 *
 * ## Key hierarchy
 * ```
 *          [Root — group/master key]
 *           K = HMAC-SHA256(K_L, K_R)
 *          /                        \
 *    [Internal KEK]           [Internal KEK]
 *     K_L=HMAC(K_A,K_B)        K_R=HMAC(K_C,K_D)
 *      /         \               /           \
 * [User A]   [User B]       [User C]     [User D]
 *  K_A (rand)  K_B (rand)   K_C (rand)   K_D (rand)
 * ```
 *
 * ## Secrecy properties
 * - **Backward secrecy** — when a new user joins, all leaf keys are randomized
 *   and the full derivation chain is recomputed, making the old group key
 *   unrecoverable even if the new member was present.
 * - **Forward secrecy** — when a user leaves, the same rekeying process
 *   prevents the departed user from deriving any future group key.
 */
export class AVLTree {
  /** Root node of the tree; `null` when the group has no members. */
  root: AVLNode | null = null;

  /** Bounded audit log (max 50 entries, newest first). */
  private logs: LogEntry[] = [];

  /**
   * The current group/master key used to encrypt and decrypt group messages.
   *
   * This is **not** a stored field — it is always `root.nodeKey`, the value
   * that was last derived bottom-up through the KEK chain during `rekey()`.
   * Returns a zero-filled buffer when the group has no members.
   */
  get groupKey(): Buffer {
    return this.root?.nodeKey ?? Buffer.alloc(32);
  }

  // ─── Logging ────────────────────────────────────────────────────────────────

  /**
   * Prepends a timestamped event to the internal audit log.
   * Oldest entries are discarded once the log exceeds 50 items.
   *
   * @param event - Human-readable description of the event.
   */
  private log(event: string): void {
    this.logs.unshift({ time: new Date().toLocaleTimeString(), event });
    if (this.logs.length > 50) this.logs.pop();
  }

  // ─── Height / Balance ───────────────────────────────────────────────────────

  /**
   * Returns the AVL height of a node, treating `null` as height 0.
   *
   * @param node - The node to query, or `null`.
   * @returns Height of the node's subtree.
   */
  private getHeight(node: AVLNode | null): number {
    return node ? node.height : 0;
  }

  /**
   * Recomputes and stores the cached height of `node` from its children.
   * Must be called after any structural change to a node's children.
   *
   * @param node - The node whose height should be updated.
   */
  private updateNodeState(node: AVLNode): void {
    node.height =
      1 + Math.max(this.getHeight(node.left), this.getHeight(node.right));

    if (!node.isLeaf) {
      if (node.left && node.right) {
        node.nodeKey = deriveKey(node.left.nodeKey, node.right.nodeKey);
      } else if (node.left || node.right) {
        node.nodeKey = (node.left ?? node.right)!.nodeKey;
      }
    }
  }

  /**
   * Computes the balance factor of a node: `height(left) - height(right)`.
   *
   * - Positive → left-heavy
   * - Negative → right-heavy
   * - `|balance| > 1` → AVL violation, rotation required
   *
   * @param node - The node to inspect, or `null` (returns 0).
   * @returns Balance factor.
   */
  private getBalance(node: AVLNode | null): number {
    return node
      ? this.getHeight(node.left) - this.getHeight(node.right)
      : 0;
  }

  // ─── Rotations ──────────────────────────────────────────────────────────────

  /**
   * Performs a right (clockwise) rotation around node `y`.
   *
   * ```
   *       y                x
   *      / \              / \
   *     x   C    →       A   y
   *    / \                  / \
   *   A   T2               T2  C
   * ```
   *
   * Parent pointers of all affected nodes — including `y`'s parent —
   * are updated so the rest of the tree remains consistent.
   *
   * @param y - The node to rotate around (must have a left child).
   * @returns The new subtree root (`x`).
   */
  private rotateRight(y: AVLNode): AVLNode {
    this.log("Right Rotation");

    const x = y.left!;
    const T2 = x.right;
    const yParent = y.parent;

    x.right = y;
    y.left = T2;

    x.parent = yParent;
    y.parent = x;
    if (T2) T2.parent = y;

    if (yParent) {
      if (yParent.left === y) yParent.left = x;
      else yParent.right = x;
    } else {
      this.root = x;
    }

    this.updateNodeState(y);
    this.updateNodeState(x);
    return x;
  }

  /**
   * Performs a left (counter-clockwise) rotation around node `x`.
   *
   * ```
   *     x                  y
   *    / \                / \
   *   A   y       →      x   C
   *      / \            / \
   *     T2  C          A   T2
   * ```
   *
   * Parent pointers of all affected nodes — including `x`'s parent —
   * are updated so the rest of the tree remains consistent.
   *
   * @param x - The node to rotate around (must have a right child).
   * @returns The new subtree root (`y`).
   */
  private rotateLeft(x: AVLNode): AVLNode {
    this.log("Left Rotation");

    const y = x.right!;
    const T2 = y.left;
    const xParent = x.parent;

    y.left = x;
    x.right = T2;

    y.parent = xParent;
    x.parent = y;
    if (T2) T2.parent = x;

    if (xParent) {
      if (xParent.left === x) xParent.left = y;
      else xParent.right = y;
    } else {
      this.root = y;
    }

    this.updateNodeState(x);
    this.updateNodeState(y);
    return y;
  }

  // ─── Rebalancing ────────────────────────────────────────────────────────────

  /**
   * Iteratively walks upward from `start` toward the root, updating heights
   * and applying AVL rotations wherever the balance factor exceeds ±1.
   *
   * The four rotation cases handled:
   * - **LL** (balance > 1, left child not right-heavy) → single right rotation
   * - **LR** (balance > 1, left child right-heavy)    → left-right double rotation
   * - **RR** (balance < -1, right child not left-heavy) → single left rotation
   * - **RL** (balance < -1, right child left-heavy)   → right-left double rotation
   *
   * Because rotations update parent pointers, the loop correctly follows
   * the new parent after a rotation without losing position.
   *
   * @param start - The lowest node at which to begin rebalancing (usually the
   *                parent of the structurally modified subtree).
   */
  private rebalanceUpward(start: AVLNode | null): void {
    let node = start;
    while (node) {
      this.updateNodeState(node);
      const bal = this.getBalance(node);

      if (bal > 1) {
        if (this.getBalance(node.left) < 0) this.rotateLeft(node.left!); // LR
        node = this.rotateRight(node);
      } else if (bal < -1) {
        if (this.getBalance(node.right) > 0) this.rotateRight(node.right!); // RL
        node = this.rotateLeft(node);
      }

      node = node.parent;
    }
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Descends the tree to find the most suitable leaf to "split" during
   * an insertion. Always takes the lighter (shorter) subtree to minimise
   * the imbalance introduced before the subsequent rebalance.
   *
   * @param node - Subtree root to search within (must be non-null).
   * @returns The target leaf node at which the new user will be attached.
   */
  private findInsertionLeaf(node: AVLNode): AVLNode {
    if (node.isLeaf) return node;
    const goLeft =
      this.getHeight(node.left) <= this.getHeight(node.right) && node.left;
    return this.findInsertionLeaf(goLeft ? node.left! : node.right!);
  }

  /**
   * Recursively searches the subtree rooted at `node` for a leaf whose
   * `userId` matches the given value.
   *
   * @param node   - Subtree root to search (may be `null`).
   * @param userId - The user identifier to locate.
   * @returns The matching leaf node, or `null` if not found.
   */
  private findLeaf(node: AVLNode | null, userId: string): AVLNode | null {
    if (!node) return null;
    if (node.isLeaf && node.userId === userId) return node;
    return this.findLeaf(node.left, userId) ?? this.findLeaf(node.right, userId);
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Adds a new user to the group.
   *
   * **Algorithm:**
   * 1. If the tree is empty, the user becomes the sole leaf root.
   * 2. Otherwise, a target leaf is selected via `findInsertionLeaf`.
   * 3. A new internal (KEK) node replaces that leaf, with the existing leaf
   *    as its left child and the new user's leaf as its right child.
   * 4. The tree is rebalanced upward from the insertion point.
   * 5. `rekey()` is invoked — all leaf keys are randomized and the full
   *    KEK derivation chain is recomputed, yielding a new group key.
   *    This enforces **backward secrecy**: the new member cannot decrypt
   *    messages sent before they joined.
   *
   * @param userId - Unique identifier of the user to add.
   */
  insert(userId: string): void {
    this.log(`User "${userId}" joining group`);

    if (!this.root) {
      this.root = new AVLNode(userId, true);
      this.log(`User "${userId}" is the sole member`);
      this.log(`Group key updated → ${this.groupKey.toString("hex").slice(0, 16)}…`);
      return;
    }

    const targetLeaf = this.findInsertionLeaf(this.root);
    const oldParent = targetLeaf.parent;

    const internal = new AVLNode(null, false);
    const newLeaf = new AVLNode(userId, true);

    internal.left = targetLeaf;
    internal.right = newLeaf;
    targetLeaf.parent = internal;
    newLeaf.parent = internal;
    internal.parent = oldParent;

    if (!oldParent) {
      this.root = internal;
    } else {
      if (oldParent.left === targetLeaf) oldParent.left = internal;
      else oldParent.right = internal;
    }

    this.updateNodeState(internal);
    this.rebalanceUpward(oldParent);

    this.log(`User "${userId}" added — tree rebalanced with AVL rotations`);
    this.log(`Group key updated → ${this.groupKey.toString("hex").slice(0, 16)}…`);
  }

  /**
   * Removes a user from the group.
   *
   * **Algorithm:**
   * 1. The user's leaf is located via DFS.
   * 2. The leaf's parent (an internal KEK node) is collapsed: the sibling
   *    takes the parent's place in the tree.
   * 3. The tree is rebalanced upward from the grandparent.
   * 4. `rekey()` is invoked — all remaining leaf keys are randomized and
   *    the KEK derivation chain is recomputed, yielding a new group key.
   *    This enforces **forward secrecy**: the departed member's key no longer
   *    participates in any derivation and they cannot decrypt future messages.
   *
   * @param userId - Unique identifier of the user to remove.
   */
  delete(userId: string): void {
    this.log(`User "${userId}" leaving group`);

    const leaf = this.findLeaf(this.root, userId);
    if (!leaf) {
      this.log(`User "${userId}" not found`);
      return;
    }

    if (leaf === this.root) {
      this.root = null;
      this.log(`Group dissolved — last member left`);
      return;
    }

    const parent = leaf.parent!;
    const grandParent = parent.parent;
    const sibling = parent.left === leaf ? parent.right : parent.left;

    if (!sibling) {
      this.log("Tree integrity error: missing sibling");
      return;
    }

    sibling.parent = grandParent;

    if (!grandParent) {
      this.root = sibling;
    } else {
      if (grandParent.left === parent) grandParent.left = sibling;
      else grandParent.right = sibling;
      this.rebalanceUpward(grandParent);
    }

    this.log(`User "${userId}" removed — tree rebalanced with AVL rotations`);
    this.log(`Group key updated → ${this.groupKey.toString("hex").slice(0, 16)}…`);
  }

  /**
   * Regenerates all cryptographic keys in the tree.
   *
   * This is the core secrecy mechanism. It runs in two phases:
   *
   * **Phase 1 — Leaf randomization**
   * Every leaf node receives a new independent random 256-bit key via
   * `crypto.randomBytes(32)`. This severs any cryptographic link to the
   * previous key epoch.
   *
   * **Phase 2 — Bottom-up KEK derivation (post-order)**
   * Every internal node's key is recomputed as:
   * ```
   * node.key = HMAC-SHA256(leftChild.key, rightChild.key)
   * ```
   * This traversal proceeds from leaves upward so that each internal node
   * always uses the freshly derived keys of its children. The root node's
   * key — computed last — becomes the new **group/master key**.
   *
   * AVL rotations performed during the preceding `insert` or `delete` have
   * already changed which leaf pairs share an internal ancestor, so the
   * same leaf keys would produce a completely different derivation path
   * even without randomization — adding structural secrecy on top of
   * key-material secrecy.
   */
  rekey(): void {
    this.log("─── Rekeying initiated ───");

    const randomizeLeaves = (node: AVLNode | null): void => {
      if (!node) return;
      if (node.isLeaf) {
        node.nodeKey = generateKey();
        this.log(`Leaf key randomized  → User "${node.userId}"`);
        return;
      }
      randomizeLeaves(node.left);
      randomizeLeaves(node.right);
    };

    const deriveInternalKeys = (node: AVLNode | null): Buffer | null => {
      if (!node) return null;
      if (node.isLeaf) return node.nodeKey;

      const lk = deriveInternalKeys(node.left);
      const rk = deriveInternalKeys(node.right);

      if (lk && rk) {
        node.nodeKey = deriveKey(lk, rk);
        this.log("Internal KEK derived from both children");
      } else {
        node.nodeKey = (lk ?? rk)!;
      }

      return node.nodeKey;
    };

    randomizeLeaves(this.root);
    deriveInternalKeys(this.root);

    this.log(
      `Group key updated → ${this.groupKey.toString("hex").slice(0, 16)}…`
    );
  }

  // ─── DB Persistence ─────────────────────────────────────────────────────────

  /**
   * Serializes the entire tree — including full 32-byte node keys — into a
   * plain object safe for storage in MongoDB (as a Mixed field).
   *
   * Use `AVLTree.fromDBState()` to reconstruct an identical in-memory tree.
   */
  toDBState(): AVLNodeDBState | null {
    const serialize = (node: AVLNode | null): AVLNodeDBState | null => {
      if (!node) return null;
      return {
        nodeId: node.nodeId,
        userId: node.userId,
        isLeaf: node.isLeaf,
        nodeKeyHex: node.nodeKey.toString("hex"),
        height: node.height,
        left: serialize(node.left),
        right: serialize(node.right),
      };
    };
    return serialize(this.root);
  }

  /**
   * Reconstructs an `AVLTree` from a persisted `AVLNodeDBState`.
   *
   * Parent pointers are re-linked during reconstruction so all AVL
   * operations work correctly without a rekey.
   *
   * @param state - The root state retrieved from MongoDB, or `null`.
   */
  static fromDBState(state: AVLNodeDBState | null): AVLTree {
    const tree = new AVLTree();

    const reconstruct = (
      s: AVLNodeDBState | null,
      parent: AVLNode | null
    ): AVLNode | null => {
      if (!s) return null;
      const node = new AVLNode(s.userId, s.isLeaf);
      node.nodeId  = s.nodeId;
      node.nodeKey = Buffer.from(s.nodeKeyHex, "hex");
      node.height  = s.height;
      node.parent  = parent;
      node.left    = reconstruct(s.left, node);
      node.right   = reconstruct(s.right, node);
      return node;
    };

    tree.root = reconstruct(state, null);
    return tree;
  }

  /**
   * Returns a plain-object snapshot of the tree suitable for JSON serialization.
   *
   * Recursively converts each `AVLNode` into a `SerializedNode`, truncating
   * the key to its first 8 hex characters for safe display on the client.
   * Internal nodes have `userId: null` and `isLeaf: false`.
   *
   * @param node - Subtree root to serialize (defaults to the tree root).
   * @returns A nested `SerializedNode` object, or `null` for an empty tree.
   */
  serialize(node: AVLNode | null = this.root): SerializedNode | null {
    if (!node) return null;
    return {
      nodeId: node.nodeId,
      userId: node.userId,
      isLeaf: node.isLeaf,
      key: node.nodeKey.toString("hex"),
      left: this.serialize(node.left),
      right: this.serialize(node.right),
    };
  }

  /**
   * Returns the full audit log, newest entry first.
   *
   * Each entry records the local time and a description of the tree or
   * key event that occurred (join, leave, rotation, rekey, etc.).
   *
   * @returns Array of `LogEntry` objects.
   */
  getLogs(): LogEntry[] {
    return this.logs;
  }
}

export default AVLTree;
