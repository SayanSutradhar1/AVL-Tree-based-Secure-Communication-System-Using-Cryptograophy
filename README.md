# AVL Tree-Based Secure Communication System

Welcome to the **AVL Tree-Based Secure Communication System** project. The primary focus of this project is the core cryptographic infrastructure designed to solve the $O(N)$ "Client-Side Fanout" bottleneck typically found in End-to-End Encrypted (E2EE) group messaging. By employing a dynamic **AVL Tree** architecture, this system enables $O(\log N)$ key management for extremely scalable and secure group communication.

> **Note:** The `client` directory provided in this repository is a demonstration-ready frontend featuring user dashboards, admin topologies, secure vaults, and dynamic key inspection overlays.

---

## 🎯 Key Features

- **$O(\log N)$ Scalability:** Key generation and rotation scale logarithmically, enabling massive group chats with minimal computational overhead.
- **Guaranteed Cryptographic Secrecy:**
  - **Backward Secrecy:** New users receive fresh keys and cannot decrypt historical messages.
  - **Forward Secrecy:** Departing users have their keys pruned and cannot decrypt future messages.
- **Localized Rekeying:** The tree smartly updates only the affected branches (path to root) during join/leave events, avoiding full-tree re-hashes.
- **OTP Account Verification:** Registration is secured via a 6-digit email OTP pipeline with an automatic revocation mechanism that purges unverified profiles if signup is aborted or window closed (via keepalive beacons).
- **Secure File Transfer:** Chunk-based secure file uploads/downloads with transit-layer RSA security, AES-256-GCM storage encryption, and dual-layered membership checking.
- **Zero-LocalStorage Session Model:** Client JWT tokens are stored exclusively in transient, tab-scoped `sessionStorage`, automatically clearing credentials when closing the browser tab.

---

## 🏗️ Core Services

The system is structured as a suite of microservices:

1. **[avl-tree-group-service](./avl-tree-group-service)**: Handles real-time group management, AVL Tree construction and rotations, message encryption/decryption, and socket signaling.
   - *Technical Docs:* [AVL Tree Theory](./avl-tree-group-service/AVL_TREE_ARCHITECTURE.md) | [Data Flow](./avl-tree-group-service/DATA_FLOW.md) | [High-Level Design](./avl-tree-group-service/HLD.md) | [Low-Level Design](./avl-tree-group-service/LLD.md)
2. **[avl-tree-auth-service](./avl-tree-auth-service)**: Manages JWT authentication, token signing/verification, and user credentials.
   - *Technical Docs:* [Auth Service README](./avl-tree-auth-service/README.md)
3. **[avl-tree-file-transfer-service](./avl-tree-file-transfer-service)**: Manages secure chunk uploading, GCM chunk encryption, on-the-fly merging, and rekeying of upload sessions.
   - *Technical Docs:* [File Transfer README](./avl-tree-file-transfer-service/README.md) | [High-Level Design](./avl-tree-file-transfer-service/HLD.md)
4. **[client](./client)**: React/Vite web application that acts as the user & admin dashboard.
   - *Technical Docs:* [Web Client README](./client/README.md)

For details on containerization and container patterns, see the [Dockerization & Microservices Guide](./docker.md).

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB (running locally or accessible via URI)
- Docker & Docker Compose (optional, for containerized run)

### Method 1: Running Concurrently via Workspace Scripts
From the repository root directory, you can run all services concurrently:
1. **Install root dependencies:**
   ```bash
   npm install
   ```
2. **Launch all services in development mode:**
   - Run Client: `npm run client`
   - Run Group Service: `npm run group-service`
   - Run Auth Service: `npm run auth-service`
   - Run File Transfer Service: `npm run file-service`

### Method 2: Running with Docker Compose
To build and spin up all containers (including services and database) in the background:
```bash
docker compose up -d --build
```

### Method 3: Running Services Individually
Navigate to any service directory (e.g., `avl-tree-group-service`), copy `.env.example` to `.env`, edit settings, and run:
```bash
npm install
npm run dev
```

---

## 🔒 Security Note

In this specific implementation, the AVL Tree calculation and message/file key derivation are performed strictly on the **server-side** to provide a seamless Web and Admin experience. This enforces mathematical secrecy rules without leaking plaintext to broadcast channels.
