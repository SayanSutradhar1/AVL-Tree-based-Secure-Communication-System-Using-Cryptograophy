# Low-Level Design (LLD)

## 1. Directory Structure & Module Responsibilities

The codebase follows a modular structure focusing on separation of concerns.

```text
src/
├── controllers/
│   ├── groupController.ts    # Request parsing & response formatting for groups
│   └── messageController.ts  # Request handling for REST-based messaging
├── lib/
│   ├── avl/AVLTree.ts        # The core mathematical & structural tree implementation
│   ├── crypto/cryptoEngine.ts# AES-256-CBC and HMAC-SHA256 wrappers
│   └── socket/chatSocket.ts  # Socket.IO event listeners and real-time broadcasting
├── models/
│   ├── Group.ts              # Mongoose schema + class wrappers for AVL serialization
│   ├── Message.ts            # Mongoose schema for encrypted chat payloads
│   └── User.ts               # Mongoose schema for user identities
├── routes/
│   ├── groupRoutes.ts        # Express routing bindings
│   └── messageRoutes.ts      
├── services/
│   ├── groupService.ts       # Orchestrates DB, AVLTree, and business logic
│   └── messageService.ts     # Handles encryption, decryption, and message DB persistence
└── server.ts                 # Express/Socket.IO initialization
```

## 2. Core Cryptographic Algorithms (`lib/`)

### 2.1 `cryptoEngine.ts`
* `generateKey()`: Returns `crypto.randomBytes(32)` (256 bits). Used for assigning fresh keys to new leaves.
* `deriveKey(leftKey, rightKey)`: Returns `crypto.createHmac('sha256', leftKey).update(rightKey).digest()`. Used for internal KEK generation.
* `encryptMessage(text, key)` / `decryptMessage(encryptedPayload, key)`: Standard AES-256-CBC using a randomly generated 16-byte IV per message.

### 2.2 `AVLTree.ts`
The strict self-balancing structure is maintained by checking `height` differences after any insertion or deletion.
* **`insert(userId)`**: Finds the optimal (lightest) subtree, creates a new internal node and new leaf, attaches the existing leaf and new leaf, and calls `rebalanceUpward()`.
* **`delete(userId)`**: Finds the leaf, replaces its parent internal node with the remaining sibling, and calls `rebalanceUpward()`.
* **`rebalanceUpward(startNode)`**: Walks the `parent` pointer up to the root. For every node, it updates the height, re-calculates the local node's key using `deriveKey()`, and performs `rotateLeft` or `rotateRight` if the AVL balance factor exceeds $\pm 1$.

## 3. Database Schema (`models/`)

### 3.1 `Group` Schema
```typescript
const GroupSchema = new Schema({
  name: { type: String },
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  keyEpoch: { type: Number, default: 0 },
  treeState: {
    type: Schema.Types.Mixed, // Stores the serialized AVLTree (AVLNodeDBState)
    default: null
  }
});
```
* **Serialization Cycle**: The `AVLTree` is instantiated via `AVLTree.fromDBState(group.treeState)` on load, mutated in memory, and then serialized back via `group.treeState = tree.toDBState()` before `group.save()`.

### 3.2 `Message` Schema
```typescript
const MessageSchema = new Schema({
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
  sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  encryptedPayload: {
    iv: { type: String, required: true },
    encryptedData: { type: String, required: true }
  },
  epoch: { type: Number, required: true }, // The Group's keyEpoch when this was sent
  timestamp: { type: Date, default: Date.now }
});
```

## 4. Business Logic Flow (`services/`)

### 4.1 Joining a Group (`groupService.addUser`)
1. Fetch `Group` from MongoDB.
2. Verify user is not already a member.
3. Deserialize `AVLTree` from `group.treeState`.
4. Call `tree.insert(userId)`. 
   * *The tree assigns a new random leaf key, updates internal keys up to the root, and handles AVL rotations.*
5. Increment `group.keyEpoch`.
6. Serialize tree back to `group.treeState`, add user to `members`, and save to MongoDB.

### 4.2 Sending a Message (`messageService.encrypt`)
1. Fetch `Group`. Check sender membership.
2. Extract the current root key: `const rootKey = group.tree.groupKey`.
3. Pass `message` and `rootKey` to `cryptoEngine.encryptMessage()`.
4. Save the returned `{ iv, encryptedData }` to a new `Message` document, tagging it with the group's current `keyEpoch`.
5. Return the payload to `chatSocket.ts` to be broadcast to the room.

### 4.3 Decrypting a Message (`messageService.decrypt`)
1. Extract `groupId` and `epoch` from the requested message.
2. Fetch `Group`. 
3. **Security Check**: If `message.epoch !== group.keyEpoch`, the server rejects the request (or fails to decrypt), as the master key has since changed due to a join/leave event.
4. Pass `encryptedPayload` and `group.tree.groupKey` to `cryptoEngine.decryptMessage()`.
5. Return plaintext privately to the requesting socket.

## 5. Socket Event Lifecycle (`chatSocket.ts`)
* `connection`: Client connects.
* `group:join`: Calls `groupService.addUser`. On success, `socket.join(roomId)` and broadcasts `group:updated` to tell clients to refetch the tree state (for the Admin UI).
* `message:send`: Encrypts payload via service, broadcasts `message:received` (only containing IV and ciphertext).
* `message:decrypt`: Decrypts payload via service, sends `message:decrypted` back to the single socket that requested it.
* `disconnect`: Handled gracefully, though formal leaves require a specific `group:leave` event to invoke AVL deletion.
