# AVL Tree Secure Communication System - File Transfer Service

This microservice is responsible for secure, chunk-based file uploads and downloads within group communication channels. It implements robust envelope encryption, transit-layer hybrid cryptography, and storage-layer encryption, all integrated with the AVL tree-based key hierarchy.

---

## 🔒 Cryptographic Architecture

To support end-to-end security and high performance, the service applies multiple cryptographic layers:

```
                  ┌─────────────────────────────────────────┐
                  │          Group AVL Key Tree             │
                  └────────────────────┬────────────────────┘
                                       │ (Current Group Key)
                                       ▼
  ┌────────────────────────────────────────────────────────────────────────┐
  │ 1. Envelope Encryption:                                                │
  │    Symmetric File Key (AES-256) is encrypted with the Group Key.       │
  │    Saved as encryptedFileKey in UploadSession / FileMetadata.          │
  └────────────────────────────────────┬───────────────────────────────────┘
                                       │
                                       ▼
  ┌────────────────────────────────────────────────────────────────────────┐
  │ 2. Storage Encryption (AES-256-GCM):                                   │
  │    Chunks are individually GCM-encrypted using the File Key.           │
  │    The 12-byte IV and 16-byte Auth Tag are appended to the chunk.      │
  │    Decrypted on-the-fly and verified via SHA-256 during merge/download.│
  └────────────────────────────────────────────────────────────────────────┘
```

1. **Envelope Encryption:**
   - On session initialization, a random 256-bit **Symmetric File Key** is generated specifically for the file.
   - This File Key is encrypted using the group's current root key (derived from the AVL Tree) and stored inside the database. Only authorized group members can decrypt the File Key to access the file content.
2. **Transit Security (Hybrid Encryption):**
   - The service supports asymmetric/hybrid transmission. It generates an ephemeral RSA-2048 keypair for the session.
   - The client encrypts the temporary chunk key using the server's public key, signs the chunk HMAC with the client's private key, and transmits chunks encrypted via AES-256-GCM.
   - The server verifies the signature, validates the HMAC integrity, and decrypts the chunk before proceeding to storage.
3. **Storage Encryption (AES-256-GCM):**
   - The server encrypts stored chunks using AES-256-GCM with the unique File Key.
   - The 12-byte initialization vector (`iv`) and 16-byte GCM authentication tag (`tag`) are appended directly to the end of the encrypted chunk file. This allows streaming, chunks validation, and easy merging.
4. **Group Rekeying:**
   - When users join or leave the group, the group service initiates a rekeying event.
   - The File Transfer Service exposes an endpoint `/group/:groupId/rekey` which re-encrypts the `fileKey` of active upload sessions from the old group key to the new group key, ensuring forward and backward secrecy during active uploads.

---

## 🛡️ Secrecy Constraints (E2EE Enforcement)

Downstream downloads and file listings enforce group secrecy policies:
- **Forward Secrecy:** Only users who are *currently* present in the group can download files. This is verified in $O(\log N)$ complexity using the balanced AVL Tree's `hasMember` operation on the group's current state.
- **Backward Secrecy:** A user cannot access files shared before they joined the group. This is enforced by storing a snapshot of the group members in `authorizedMembers` at the moment of upload completion. The download middleware verifies both conditions.

---

## 🔌 API Endpoints

### Upload Routes (`/api/upload`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| **POST** | `/init` | Initializes a chunk-based upload session | Yes (JWT + Group Member) |
| **POST** | `/chunk` | Receives and verifies a single chunk | Yes (JWT) |
| **POST** | `/complete` | Merges all chunks on-the-fly and creates file metadata | Yes (JWT) |
| **GET** | `/status/:id` | Returns active upload status and missing chunk list | Yes (JWT) |
| **DELETE** | `/:id` | Cancels the upload and cleans up temporary chunk files | Yes (JWT) |
| **POST** | `/group/:groupId/rekey` | Internally invoked to update active sessions' keys | No (Internal/Service) |

### Download Routes (`/api/download`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| **GET** | `/group/:groupId` | Lists all files shared within a group (Backward Secrecy filtered) | Yes (JWT + Group Member) |
| **GET** | `/:id` | Streams the decrypted file (enforces Forward & Backward Secrecy) | Yes (JWT + Group Member) |

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js (v18+)
- MongoDB (shared with auth & group services)

### 2. Installation
Navigate to the file transfer service directory and install the dependencies:
```bash
cd avl-tree-file-transfer-service
npm install
```

### 3. Environment Configuration
Create a `.env` file in the root of `avl-tree-file-transfer-service/`:
```env
PORT=5070
MONGODB_URI=mongodb://127.0.0.1:27017/avl-secure-chat
DB_NAME=avl-secure-chat
CLIENT_URL=http://localhost:5173
JWT_SECRET=your_jwt_secret_key_here
UPLOAD_DIR=./uploads
GROUP_SERVICE_URL=http://localhost:5000
```

### 4. Running the Service
- **Development Mode:** Run with hot reloading via `ts-node-dev`:
  ```bash
  npm run dev
  ```
- **Production Build:** Build TypeScript to Javascript and run:
  ```bash
  npm run build
  npm start
  ```
