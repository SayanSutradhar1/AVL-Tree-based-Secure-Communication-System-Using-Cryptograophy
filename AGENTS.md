# Agentic Memory: AVL Tree-Based Secure Communication System

This document serves as the **Agentic Memory** for the AVL Tree-Based Secure Communication System. It provides future AI agents with an overview of the system's purpose, design patterns, core mathematical algorithms, directory structure, database schemas, and critical guidelines for development.

---

## 1. Project Purpose & Core Problems Solved

### The Problem: O(N) Client-Side Fanout in Group Chats
In standard End-to-End Encrypted (E2EE) messaging systems, group chats scale poorly. When a member sends a message, they must encrypt the message payload $N$ times (once using the public key of each of the other $N$ members) and send all $N$ ciphertexts. This causes:
- **Bandwidth Bottleneck:** High upload cost on the client device.
- **Computational Overhead:** $O(N)$ encryption operations per message.

### The Solution: Logical Key Hierarchy (LKH) via AVL Trees
To solve this, this project uses a hierarchical key management structure:
1. **Users as Leaf Nodes:** Each user is assigned to a unique leaf node at the bottom of the tree, holding a randomly generated secret key.
2. **Key Encryption Keys (KEKs) as Internal Nodes:** Internal nodes do not belong to users. Their keys are mathematically derived from their children's keys:
   $$\text{Key} = \text{HMAC-SHA256}(\text{LeftChild\_Key}, \text{RightChild\_Key})$$
3. **Master Group Key at Root:** The root of the tree holds the final derived key, which is used to encrypt the actual message payloads.

### Secrecy Constraints
- **Backward Secrecy (Join Event):** When a new user joins, a new leaf is inserted. Only the path from the new leaf up to the root is re-derived. Since the new user does not have the previous keys of the ancestor internal nodes, they cannot decrypt historical messages.
- **Forward Secrecy (Leave Event):** When a member leaves, their leaf is deleted, and its parent internal node is collapsed. The keys on the path to the root are re-derived using fresh cryptographic computations. The departed member cannot compute the new root key as they do not possess the keys of the remaining sibling nodes.

### Why AVL Trees?
Standard binary trees can become unbalanced, leading to a height of $O(N)$. In a key tree, **Tree Height = Computation Cost**. If a tree is unbalanced, the path to the root scales to $O(N)$. By using a strictly self-balancing **AVL Tree**, the height difference between any two subtrees is guaranteed to be at most 1. This keeps tree operations and key derivation strictly $O(\log N)$.

---

## 2. Directory Structure & Key Code References

The workspace is divided into four primary sub-projects:
1. **[avl-tree-group-service](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service)**: The Node.js/TypeScript backend group management & AVL Tree service.
2. **[avl-tree-auth-service](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-auth-service)**: The Node.js/TypeScript JWT authentication service.
3. **[avl-tree-file-transfer-service](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service)**: The Node.js/TypeScript chunk-based secure file transfer service.
4. **[client](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/client)**: The React/Vite/TypeScript frontend web application.

Here is the structural map of the project with absolute links to key files:

### Backend Structure (`avl-tree-group-service`)
- **[server.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/server.ts)**: Entry point initializing Express, HTTP server, and Socket.IO.
- **Core Library (`src/lib`)**:
  - **[AVLTree.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/lib/avl/AVLTree.ts)**: The primary AVL tree implementation containing self-balancing rotations, node insertion, node deletion, and node key derivations.
  - **[cryptoEngine.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/lib/crypto/cryptoEngine.ts)**: Cryptographic wrapper using Node.js's native `crypto` module. Contains key generation (`generateKey`), derivation (`deriveKey` via `HMAC-SHA256`), and payload encryption/decryption (`encryptMessage`/`decryptMessage` via `AES-256-CBC`).
  - **[chatSocket.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/lib/socket/chatSocket.ts)**: Handles real-time WebSockets communication (handling `group:join`, `group:leave`, `message:send`, `message:decrypt`).
- **Database Models (`src/models`)**:
  - **[Group.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/models/Group.ts)**: Mongoose schema representing group state, including the `keyEpoch` and a serialized representation of the AVL tree (`treeState`).
  - **[Message.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/models/Message.ts)**: Mongoose schema representing encrypted messages, stamped with the security `epoch`.
  - **[User.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/models/User.ts)**: Mongoose schema for user entities.
- **Service Layers (`src/services`)**:
  - **[groupService.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/services/groupService.ts)**: Coordinates MongoDB storage, user addition/removal, and AVL tree state deserialization/serialization.
  - **[messageService.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/services/messageService.ts)**: Manages encryption and decryption requests by retrieving the correct group key from the AVL tree.

### Authentication Service Structure (`avl-tree-auth-service`)
- **[server.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-auth-service/src/server.ts)**: Entry point initializing Express, CORS, and Mongoose connection.
- **[authRoutes.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-auth-service/src/routes/authRoutes.ts)**: Express router for register, login, and verify.
- **[authController.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-auth-service/src/controllers/authController.ts)**: Register, login, and verify logic using `bcryptjs` and `jsonwebtoken`.
- **[authMiddleware.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-auth-service/src/middleware/authMiddleware.ts)**: JWT validation middleware.
- **[User.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-auth-service/src/models/User.ts)**: User schema and model with password hashing compatibility.

### File Transfer Service Structure (`avl-tree-file-transfer-service`)
- **[server.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/server.ts)**: Entry point initializing Express, CORS, and starting the HTTP server.
- **Routes & Controllers (`src/routes`, `src/controllers`)**:
  - **[uploadRoutes.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/routes/uploadRoutes.ts)** & **[uploadController.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/controllers/uploadController.ts)**: Handlers for upload initialization, secure chunk uploading, cancellation, completion (merging), and group rekeying.
  - **[downloadRoutes.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/routes/downloadRoutes.ts)** & **[downloadController.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/controllers/downloadController.ts)**: Handlers for listing files shared in a group and streaming/downloading files.
- **Database Models (`src/models`)**:
  - **[FileMetadata.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/models/FileMetadata.ts)**: Stores metadata of completed/merged files, including size, filename, checksum, and an authorized members list snapshot.
  - **[UploadSession.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/models/UploadSession.ts)**: Stores active chunk-upload session states, including keys, keyEpoch, server RSA keys, and chunk index tracking.
- **Service Layers (`src/services`)**:
  - **[uploadService.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/services/uploadService.ts)**: Coordinates session creation, GCM encryption of uploaded chunks, and key rotation/rekeying of active sessions.
  - **[mergeService.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/services/mergeService.ts)**: Decrypts chunk files on-the-fly, joins them, verifies the total file SHA-256 hash, and saves the final [FileMetadata](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/models/FileMetadata.ts).
  - **[downloadService.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/services/downloadService.ts)**: Streams the decrypted file to the client with HTTP Range requests support.
- **Middlewares (`src/middleware`)**:
  - **[authMiddleware.ts](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/middleware/authMiddleware.ts)**: Performs JWT validation, plus **Forward Secrecy** verification (using balance-tree-balanced $O(\log N)$ AVL tree checking if the requester is currently in the group) and **Backward Secrecy** verification (ensuring the user was in the group at the time of file completion).

### Frontend Structure (`client`)
- **[App.tsx](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/client/src/App.tsx)**: Main React routing entrypoint.
- **[UserContext.tsx](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/client/src/context/UserContext.tsx)**: Manages user session state globally.
- **User Portal Pages (`src/pages/user`)**:
  - **[UserHome.tsx](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/client/src/pages/user/UserHome.tsx)**: Home dashboard where users view joined groups and create new groups.
  - **[GroupChat.tsx](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/client/src/pages/user/GroupChat.tsx)**: Interactive group messaging window handling local decryption.
- **Admin Portal Pages (`src/pages/admin`)**:
  - **[AdminDashboard.tsx](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/client/src/pages/admin/AdminDashboard.tsx)**: Displays overall active groups, user statistics, and server status.
  - **[GroupDetail.tsx](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/client/src/pages/admin/GroupDetail.tsx)**: Uses **React Flow** to render a graphical representation of the live AVL Tree structure, showing nodes, balance factors, KEKs, and tree depth.

---

## 3. Data Lifecycle & Cryptographic Flow

Here is a step-by-step trace of how the systems communicate and how cryptographic keys flow:

1. **Group Creation:**
   - A client makes a `POST` request to `/api/groups`.
   - [groupService](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/services/groupService.ts) instantiates a new [AVLTree](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/lib/avl/AVLTree.ts) instance with a `root = null`.
   - The empty tree is serialized and stored in MongoDB under [Group](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/models/Group.ts) schema.

2. **User Join Event (`group:join`):**
   - The user client triggers `group:join` via WebSockets.
   - [groupService](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/services/groupService.ts) fetches the group from the DB, deserializes `treeState` back into the [AVLTree](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/lib/avl/AVLTree.ts) class, and calls `tree.insert(userId)`.
   - The tree finds the lightest subtree path, adds a new internal node + leaf node, and balances itself through left/right rotations if height balance factor deviates.
   - The tree assigns a new random 256-bit key to the new leaf and re-calculates all parent keys along the path to the root using:
     `parentKey = HMAC-SHA256(leftKey, rightKey)`
   - The new root key becomes the active `groupKey`.
   - The group's `keyEpoch` is incremented. The updated tree state is serialized and saved to MongoDB. A `group:updated` broadcast is sent to notify the Admin React Flow diagram.

3. **Sending a Message (`message:send`):**
   - User types a message and sends it via Socket.IO.
   - [messageService](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/services/messageService.ts) checks if the sender is an authorized group member, retrieves the current `groupKey` (the root key of the tree), and encrypts the message using [cryptoEngine](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/lib/crypto/cryptoEngine.ts) via `AES-256-CBC` with a unique 16-byte initialization vector (`iv`).
   - The message is stored in the database under the [Message](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/models/Message.ts) schema, including the encrypted text, IV, and the current group `epoch`.
   - The server broadcasts the `encryptedPayload` (containing ONLY the `iv` and `encryptedData` ciphertext) to the group. Plaintext is **never** broadcasted to the socket room.

4. **Reading / Decrypting a Message (`message:decrypt`):**
   - When a user's client receives a new message, it emits `message:decrypt` to the server over its private websocket.
   - [messageService](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/services/messageService.ts) matches the message's `epoch` with the group's current `keyEpoch`.
   - If they match, the server retrieves the current root `groupKey`, decrypts the ciphertext using [cryptoEngine](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-group-service/src/lib/crypto/cryptoEngine.ts), and returns the plaintext string *privately* to that user's socket only.
   - **Epoch Mismatch:** If the message epoch doesn't match the group's current key epoch (i.e. someone joined or left in the meantime), decryption fails. The client must cache decrypted messages locally to avoid losing chat history.

5. **User Leave Event (`group:leave`):**
   - When a user leaves, the backend deletes the leaf node.
   - The tree collapses the leaf's parent internal node and links the remaining sibling directly to the grandparent.
   - It performs re-balancing rotations and re-derives parent keys from the modified path up to the root.
   - The group's `keyEpoch` is incremented. The departed user no longer has a leaf node in the tree and cannot compute any new internal keys or the new root master key (Forward Secrecy).

6. **Chunk-Based File Uploading & Merge:**
   - A client initiates upload via `POST /api/upload/init`. The server generates a random `fileKey`, encrypts it with the current AVL tree root `groupKey`, and starts a session.
   - The client uploads chunks. For each chunk, the server receives the chunk, decrypts any transit encryption (if present), performs a SHA-256 integrity check, encrypts the chunk using `fileKey` under `AES-256-GCM`, appends the storage IV and tag, and writes it to disk.
   - Upon uploading all chunks, the client calls `POST /api/upload/complete`. The service decrypts all chunks on-the-fly, streams them into a merged file, verifies the final file hash, saves a [FileMetadata](file:///C:/Users/HP/Documents/Projects/AVL_Tree_Based_Secure_Communication_Using_Cryptography/avl-tree-file-transfer-service/src/models/FileMetadata.ts) document mapping the file's authorized members to a snapshot of the current group members list, and triggers a group rekey.

7. **File Downloading & Secrecy Checks:**
   - The user calls `GET /api/download/:id`.
   - The file transfer service checks the user's JWT.
   - **Forward Secrecy check:** The service reconstructs the group's current AVL tree and verifies the user is *currently* in the tree ($O(\log N)$ operation). If they left the group, they cannot download.
   - **Backward Secrecy check:** The service checks if the user's ID exists in the file's `authorizedMembers` array. If they joined the group *after* the file was uploaded, they cannot download it.

---

## 4. Run & Development Commands

### Running via Workspace Root scripts
From the root directory, you can run all services concurrently:
- Client: `npm run client`
- Group Service: `npm run group-service`
- Auth Service: `npm run auth-service`
- File Service: `npm run file-service`

### Running with Docker Compose
Ensure Docker is installed and running, then start the whole system:
```bash
docker compose up -d --build
```

### Backend (`avl-tree-group-service`)
1. **Install Dependencies:**
   ```bash
   cd avl-tree-group-service
   npm install
   ```
2. **Environment Configuration:**
   Create a `.env` file in the root of the backend folder:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/avl-secure-chat
   CLIENT_URL=http://localhost:5173
   DB_NAME=avl-secure-chat
   ```
3. **Run Dev Server:**
   ```bash
   npm run dev
   ```
4. **Compile TypeScript:**
   ```bash
   npm run build
   ```

### Authentication Service (`avl-tree-auth-service`)
1. **Install Dependencies:**
   ```bash
   cd avl-tree-auth-service
   npm install
   ```
2. **Environment Configuration:**
   Create a `.env` file in the root of the auth folder:
   ```env
   PORT=5050
   MONGODB_URI=mongodb://127.0.0.1:27017/avl-secure-chat
   CLIENT_URL=http://localhost:5173
   DB_NAME=avl-secure-chat
   JWT_SECRET=your_jwt_secret
   ```
3. **Run Dev Server:**
   ```bash
   npm run dev
   ```
4. **Compile TypeScript:**
   ```bash
   npm run build
   ```

### File Transfer Service (`avl-tree-file-transfer-service`)
1. **Install Dependencies:**
   ```bash
   cd avl-tree-file-transfer-service
   npm install
   ```
2. **Environment Configuration:**
   Create a `.env` file in the root of the file transfer folder:
   ```env
   PORT=5070
   MONGODB_URI=mongodb://127.0.0.1:27017/avl-secure-chat
   CLIENT_URL=http://localhost:5173
   DB_NAME=avl-secure-chat
   JWT_SECRET=your_jwt_secret
   UPLOAD_DIR=./uploads
   GROUP_SERVICE_URL=http://localhost:5000
   ```
3. **Run Dev Server:**
   ```bash
   npm run dev
   ```
4. **Compile TypeScript:**
   ```bash
   npm run build
   ```

### Frontend (`client`)
1. **Install Dependencies:**
   ```bash
   cd client
   npm install
   ```
2. **Environment Configuration:**
   Create a `.env.local` file in the root of the client folder:
   ```env
   VITE_GROUP_URL=http://localhost:5000
   VITE_AUTH_URL=http://localhost:5050
   VITE_FILE_TRANSFER_URL=http://localhost:5070
   ```
3. **Run Dev Server (Vite):**
   ```bash
   npm run dev
   ```

---

## 5. Development Guidelines for Future Agents

When modifying this project, keep the following architectural invariants in mind:

- **Mathematical Secrecy Invariants:** Always ensure that changes to the tree structure (e.g. balance rotations, leaf merges) automatically trigger a bottom-up key derivation recalculation for all ancestor nodes up to the root. Failing to do so will desynchronize the group key.
- **Server-Side Calculations:** Although the clients fetch the tree state (to visualize the AVL Tree via React Flow in the Admin Dashboard), the keys themselves are derived and stored on the server. Make sure that sensitive key buffers are handled as `Buffer` objects in memory and zeroed out/properly stored in DB as hexadecimal strings in a secure manner.
- **Database Serialization:** The database stores `treeState` as a raw nested object. When updating the tree, always fetch the group, call `AVLTree.fromDBState(group.treeState)`, perform mutations on the tree instance, serialize it using `tree.toDBState()`, increment the `keyEpoch`, and save the group document.
- **Real-Time Synchronicity:** Any operation that alters group memberships (Join/Leave/Delete) must broadcast a `group:updated` socket event containing the new serialized tree structure so the Admin UI and User UIs can react immediately.
- **Message Decryption:** Never broadcast decrypted messages. Plaintext decryption must remain a private, single-socket request-response cycle.
- **File Transfer Security & Secrecy:** Any modifications to file upload or download routes must respect the dual validation for Forward Secrecy ($O(\log N)$ AVL tree membership check) and Backward Secrecy (checking user inclusion in the `authorizedMembers` snapshot of the file).
- **Active Session Rekeying:** Ensure that group membership changes (joins/leaves) trigger a rekeying API call to the file transfer service (`/api/upload/group/:groupId/rekey`) to keep active upload sessions key-synchronized with the new epoch group key.
- **OTP Account Verification Lifecycle:** When creating a user registration, the record remains in an unverified state (`verified: false`) until authorized via `/auth/verify-otp`. If registration is aborted, cancelled, or the browser window is closed mid-verification, client hooks must call `/auth/revoke-registration` using keepalive beacon requests to cleanly delete the unverified document.
- **Zero-LocalStorage Session Model:** Client-side JWTs, tokens, and active session objects must be stored in tab-scoped, transient `sessionStorage` rather than `localStorage` to ensure automatic session teardowns when the browser tab is closed.
