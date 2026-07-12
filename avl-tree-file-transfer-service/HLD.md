# High-Level Design (HLD) - Secure File Transfer Service

## 1. Introduction & Objective

The **Secure File Transfer Service** is a dedicated microservice within the AVL Tree-Based Secure Communication System. Its main objective is to handle chunk-based, encrypted file uploads and downloads within secure group communication channels. 

Traditional E2EE file transfers either suffer from huge computational overhead (encrypting the file multiple times for each recipient) or security flaws. This service resolves these challenges by combining:
- **Envelope Encryption:** A unique file encryption key (`fileKey`) is generated per file, which is encrypted using the group's current root key (from the AVL Tree).
- **Chunk-Based Uploads:** Files are segmented and uploaded in 1MB chunks, minimizing memory overhead and supporting resilient resumable upload patterns.
- **Transit and Storage Cryptography:** Employs hybrid asymmetric/symmetric cryptography during transit and AES-256-GCM for storage encryption.
- **Strict Secrecy Policy Enforcement:** Integrates with the AVL Tree to guarantee **Forward Secrecy** ($O(\log N)$ membership verification) and **Backward Secrecy** (group membership snapshot verification) during file listings and downloads.

---

## 2. System Architecture

The service interfaces with the client frontend, the main group communication service, and a shared MongoDB database.

```mermaid
graph TD
    Client[Client Frontend]
    FileService[File Transfer Service]
    GroupService[Group Comm Service]
    DB[(Shared MongoDB)]
    Storage[(Disk Storage /uploads)]

    %% Operations
    Client -->|1. Init Session / Upload Chunks / Complete| FileService
    FileService -->|2. Check Membership & Get Keys| DB
    FileService -->|3. Save Chunks / Merged File| Storage
    FileService -->|4. Complete & Trigger Rekey| GroupService
    GroupService -->|5. Rekey Active Sessions| FileService
    Client -->|6. Download File / List Files| FileService
```

### Flow of Interactions
1. **Upload Initialization:** The client initializes an upload session. The service connects to MongoDB, retrieves the group's AVL Tree state, ensures the user is a member, generates a random `fileKey`, and encrypts the `fileKey` using the AVL Tree root key.
2. **Chunk Processing:** The client encrypts and transmits chunks. The service verifies the transmission integrity, decrypts transit encryption, encrypts chunks with the `fileKey` via AES-256-GCM, and saves them to disk.
3. **Merge & Complete:** On completion, the service decrypts all chunks on-the-fly, streams them into a merged file, verifies the total file checksum, records a group membership snapshot in MongoDB, and triggers a rekey on the group service.
4. **Rekey Propagation:** If a group member joins or leaves during an active upload, the Group Service notifies the File Transfer Service, which re-encrypts the active session's `fileKey` envelope without touching the stored chunk data.
5. **Download Security Check:** When a user requests a file, the service reconstructs the current AVL Tree from MongoDB to check if the user is a current member (Forward Secrecy) and verifies the user is present in the file's upload-time snapshot (Backward Secrecy).

---

## 3. Key Components

### 3.1 Upload Session Service (`uploadService.ts`)
* **Session Lifecycle Manager:** Coordinates session creation, status polling (tracking uploaded vs missing chunks), cancellation, and cleanup.
* **Hybrid Transit Decryptor:** Handles ephemeral RSA key pair generation per session, validates client signatures on chunk HMACs, and handles asymmetric chunk decryption.
* **Envelope Encryption Engine:** Encrypts the static `fileKey` with the dynamic group key, creating the secure key envelope.

### 3.2 Chunk Merge Service (`mergeService.ts`)
* **On-the-fly Decryptor:** Streams and decrypts GCM storage chunks sequentially without reading the full file into memory.
* **Integrity Verifier:** Feeds the plaintext stream to a SHA-256 generator to confirm the final file hash matches the client's expectation.
* **Metadata Register:** Saves the final file metadata, including a snapshot of the group's current members (`authorizedMembers`).

### 3.3 Download Service (`downloadService.ts`)
* **Decrypted Streamer:** Pipes the merged file directly to the client response.
* **Range Request Processor:** Supports standard HTTP Range requests (`bytes=start-end`), enabling multi-threaded downloads, pausing/resuming, and media scrubbing/seeking.

### 3.4 Cryptographic Layer (`cryptoEngine.ts` / Node Native `crypto`)
* **Symmetric Primitives:** AES-256-CBC (for group keys/re-keying) and AES-256-GCM (for individual file and chunk storage).
* **Asymmetric Primitives:** RSA-OAEP with SHA-256 padding for ephemeral session transit keys.
* **Signatures & Integrity:** SHA-256 hashing and HMAC validation.

---

## 4. Key Design Decisions

1. **Static File Key with Envelope Rekeying:**
   Instead of encrypting the entire file payload with the group key directly (which changes frequently), we encrypt the file with a static `fileKey`. Only this `fileKey` is encrypted with the volatile group key. When group membership changes, we only need to decrypt and re-encrypt the 32-byte `fileKey` (envelope re-keying). This avoids expensive file-level re-encryption operations.
2. **Appended IV and Tag in Chunk Storage:**
   Each GCM-encrypted chunk is stored with its 12-byte IV and 16-byte GCM authentication tag appended at the end of the file. This layout keeps chunk data contiguous and makes on-the-fly streaming decryption extremely straightforward during the final merge process.
3. **Double-Enforced Secrecy Middlewares:**
   - **Forward Secrecy:** Checked dynamically during download requests using the AVL Tree $O(\log N)$ membership check. If a user is removed from the group, their access to any group file is immediately revoked.
   - **Backward Secrecy:** Enforced by storing the array of active user IDs (`authorizedMembers`) in the file metadata at completion time. Users who join the group later cannot download previously uploaded files.
4. **On-the-Fly Sequential Merging:**
   To maintain a low memory footprint and support arbitrarily large files, the merge service streams chunk decryption chunk-by-chunk using Node.js filesystem streams. Plaintext files are stored in a protected folder on the server and served securely via authorized HTTP Range responses.

---

## 5. Non-Functional Requirements

* **Performance & Memory Footprint:** Employs strictly stream-based processing for both merge and download operations, keeping the RAM utilization capped even for files larger than 1GB.
* **Security:** Cryptographic separation of transit-layer keys, storage-layer keys, and group-membership keys. Direct validation of file integrity via multi-tier SHA-256 checksums.
* **Reliability:** Chunk-level validation ensures that if a single chunk is corrupted in transit, only that specific chunk needs to be re-uploaded. Active upload session states are persisted to survive server crashes.
* **Interoperability:** Built with standard Node.js native cryptographic modules, ensuring complete independence from external binary wrappers.

---

## 6. Technical Aspects of Integrity Check in File Transfer Channel

The File Transfer Service guarantees strict integrity and non-tampering of file payloads across the entire data pipeline (Client -> Network -> Server Temp Storage -> Server Long-Term Storage -> Client Download). This is achieved through a multi-tiered verification framework:

### 6.1 Chunk-Level Plaintext Integrity Check
- **Client Action:** For every 1MB chunk, the client computes a SHA-256 hash (`chunkChecksum`) of the raw chunk bytes before applying any transmission-layer encryption.
- **Server Action:** When the server receives the chunk (and decrypts it if hybrid transit security is enabled), it computes a SHA-256 hash of the resulting plaintext chunk.
- **Verification:** The computed hash is compared to the query parameter `chunkChecksum`. If they do not match, the chunk is discarded, and the server returns a `400 Bad Request`. This isolates and resolves network transfer corruption at the boundaries.

### 6.2 Transit Ciphertext Integrity Check (Authenticated Transmission)
When hybrid security parameters are present, the transmission of chunks is protected by a symmetric/asymmetric envelope that enforces ciphertext integrity:
1. **HMAC-SHA256 Generation:** The client generates a random symmetric `chunkKey` for the chunk, encrypts it with the server's session-specific RSA public key, encrypts the chunk bytes, and computes an `HMAC-SHA256` over the encrypted bytes using the `chunkKey`.
2. **Signature & Authentication:** The client signs this HMAC value using the client's private RSA key, producing `chunkSignature`.
3. **Verification on Server:** 
   - The server decrypts `chunkKey` using its RSA private key.
   - It verifies the `chunkSignature` on the `chunkHmac` using the client's RSA public key.
   - It re-computes the HMAC of the received ciphertext using `chunkKey` and compares it to the verified `chunkHmac`.
   - Any modification of the ciphertext in transit immediately invalidates the HMAC or the signature, causing the server to reject the chunk before decryption occurs.

### 6.3 Storage-Layer Cryptographic Integrity Check (AES-GCM Auth Tags)
- **Encryption:** When a chunk is saved to disk, it is encrypted using the file's symmetric `fileKey` with `AES-256-GCM`. This cipher generates a 16-byte authentication tag representing the integrity of the ciphertext.
- **Storage Layout:** The server appends the 12-byte initialization vector (`iv`) and the 16-byte authentication tag directly to the end of the encrypted chunk file.
- **Verification:** During the merging process, the server reads the tail 28 bytes of each chunk file to extract the IV and tag. The `crypto.createDecipheriv("aes-256-gcm", fileKey, iv)` decipher stream is updated with the chunk's ciphertext, and `decipher.final()` validates the tag. If a chunk file on disk has been corrupted or modified, GCM verification fails, throwing a fatal error and aborting the merge.

### 6.4 Whole-File Plaintext Integrity Check (End-to-End Checksum)
- **Pre-Upload Registration:** On initialization (`POST /upload/init`), the client provides `finalChecksum`, which is the SHA-256 hash of the entire assembled plaintext file.
- **Streaming Verification:** During the merging phase, decrypted chunk bytes are piped directly into a `crypto.Hash` stream.
- **Verification & Cleanup:** Once all chunks are merged and the write stream flushes, the final computed hash is compared against the pre-registered `finalChecksum`. If they mismatch:
  - The merged file is instantly deleted from disk.
  - The upload session status is set to `failed`.
  - An error is returned to the client, forcing a re-upload of the file.

