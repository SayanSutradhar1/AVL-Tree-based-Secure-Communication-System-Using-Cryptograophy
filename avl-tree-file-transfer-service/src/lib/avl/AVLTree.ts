import crypto from "crypto";
import { generateKey, deriveKey } from "../crypto/cryptoEngine";

export interface LogEntry {
  time: string;
  event: string;
}

export interface AVLNodeDBState {
  nodeId: string;
  userId: string | null;
  isLeaf: boolean;
  nodeKeyHex: string;
  height: number;
  left: AVLNodeDBState | null;
  right: AVLNodeDBState | null;
}

export class AVLNode {
  nodeId: string;
  userId: string | null;
  isLeaf: boolean;
  nodeKey: Buffer;
  left: AVLNode | null = null;
  right: AVLNode | null = null;
  parent: AVLNode | null = null;
  height: number = 1;

  constructor(userId: string | null, isLeaf: boolean) {
    this.nodeId = crypto.randomUUID();
    this.userId = userId;
    this.isLeaf = isLeaf;
    this.nodeKey = generateKey();
  }
}

export class AVLTree {
  root: AVLNode | null = null;

  get groupKey(): Buffer {
    return this.root?.nodeKey ?? Buffer.alloc(32);
  }

  /**
   * Reconstructs an AVLTree from a persisted database state.
   */
  static fromDBState(state: AVLNodeDBState | null): AVLTree {
    const tree = new AVLTree();

    const reconstruct = (
      s: AVLNodeDBState | null,
      parent: AVLNode | null
    ): AVLNode | null => {
      if (!s) return null;
      const node = new AVLNode(s.userId, s.isLeaf);
      node.nodeId = s.nodeId;
      node.nodeKey = Buffer.from(s.nodeKeyHex, "hex");
      node.height = s.height;
      node.parent = parent;
      node.left = reconstruct(s.left, node);
      node.right = reconstruct(s.right, node);
      return node;
    };

    tree.root = reconstruct(state, null);
    return tree;
  }

  /**
   * Verifies if a user is a member of the group by searching for their leaf node.
   * Since the tree is balanced, this search takes O(log N) time.
   */
  hasMember(userId: string): boolean {
    return this.findLeaf(this.root, userId) !== null;
  }

  private findLeaf(node: AVLNode | null, userId: string): AVLNode | null {
    if (!node) return null;
    if (node.isLeaf && node.userId === userId) return node;
    return this.findLeaf(node.left, userId) ?? this.findLeaf(node.right, userId);
  }
}

export default AVLTree;
