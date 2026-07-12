# AVL Tree Secure Communication System - Group & Tree Management Service

This is the primary microservice responsible for real-time group management, self-balancing AVL tree operations, cryptographic key derivations, message encryption/decryption, and socket-based message signaling.

---

## 🌲 Cryptographic & Algorithmic Architecture

Standard group chats in End-to-End Encrypted (E2EE) applications suffer from a **Client-Side Fanout Bottleneck** ($O(N)$ upload bandwidth/encryption overhead). This service solves the problem using a **Logical Key Hierarchy (LKH)** implemented via an **AVL Tree**:

### 1. Key Derivation & Hierarchical KEKs
- **Leaf Nodes:** Represent active group members, containing a randomly generated 256-bit secret key.
- **Internal Nodes (KEKs):** Key Encryption Keys that do not belong to users. Their keys are dynamically derived from their children:
  $$\text{Key} = \text{HMAC-SHA256}(\text{LeftChild\_Key}, \text{RightChild\_Key})$$
- **Root Node (Master Key):** The final derived key of the root node is used as the active `groupKey` to encrypt the actual message payloads.

### 2. Logarithmic Secrecy Updates ($O(\log N)$ Complexity)
- **Backward Secrecy (Join Event):** When a new user joins, they are inserted as a leaf. The keys on the path from the new leaf up to the root are re-derived. The new user cannot compute historical keys as they do not possess the prior keys of their sibling nodes.
- **Forward Secrecy (Leave Event):** When a user leaves, their leaf is deleted, and its parent internal node is collapsed. The keys on the path to the root are re-derived with fresh randomness. The departed user cannot compute the new root key because they lack the keys of the remaining siblings.
- **Self-Balancing AVL Invariants:** Traditional binary trees can degrade to $O(N)$ depth. By performing left/right rotations during mutations, the service guarantees a balanced height of $O(\log N)$, keeping cryptographic re-derivations extremely lightweight.

---

## 🔌 API & Communication Interfaces

### REST API Endpoints (`/api/groups` & `/api/users`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| **POST** | `/groups` | Creates a new group with a serialized empty AVL tree | Yes (JWT) |
| **GET** | `/groups` | Lists active, non-dissolved groups | Yes (JWT) |
| **GET** | `/groups/:groupId` | Fetches a group's details and serialized tree snapshot | Yes (JWT) |
| **DELETE** | `/groups/:groupId` | Forces dissolution of a group | Yes (Admin JWT) |
| **GET** | `/groups/:groupId/logs` | Retrieves audit logs (rotations, joins, leaves) of the tree | Yes (Admin JWT) |
| **GET** | `/users/:userId` | Retrieves a user's details and their joined group list | Yes (JWT) |

### WebSocket Signaling (`Socket.IO`)
Clients communicate in real time over authenticated websocket connections:
* **`group:join`:** Joins a group room. Registers the user's socket connection, updates the group's tree state in MongoDB, and broadcasts `group:updated` to the room.
* **`group:leave`:** Leaves a group. Prunes the user's leaf node from the AVL tree, recalculates ancestor keys, and broadcasts `group:updated`.
* **`message:send`:** Receives a plaintext message from the sender, encrypts it using `AES-256-CBC` with the current root `groupKey`, saves the ciphertext with the current `keyEpoch` index in MongoDB, and broadcasts the `encryptedPayload` (containing only the IV and ciphertext) to the socket room.
* **`message:decrypt`:** Direct private socket event. Validates the client's membership, matches the message's encryption `epoch` with the group's current root key, decrypts the ciphertext, and returns the plaintext string privately to that user's socket session.

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js (v18+)
- MongoDB running locally or accessible via URI

### 2. Installation
Navigate to the group service directory and install the dependencies:
```bash
cd avl-tree-group-service
npm install
```

### 3. Environment Configuration
Create a `.env` file in the root of `avl-tree-group-service/`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/avl-secure-chat
DB_NAME=avl-secure-chat
CLIENT_URL=http://localhost:5173
```

### 4. Running the Service
- **Development Mode:** Run with hot reloading:
  ```bash
  npm run dev
  ```
- **Production Build:** Build TypeScript to Javascript and run:
  ```bash
  npm run build
  npm start
  ```
