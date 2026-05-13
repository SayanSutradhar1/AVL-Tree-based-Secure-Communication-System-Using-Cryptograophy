# AVL Tree-Based Secure Communication System

Welcome to the **AVL Tree-Based Secure Communication System** project. The primary focus of this project is the core cryptographic infrastructure designed to solve the $O(N)$ "Client-Side Fanout" bottleneck typically found in End-to-End Encrypted (E2EE) group messaging. By employing a dynamic **AVL Tree** architecture, this system enables $O(\log N)$ key management for extremely scalable and secure group communication.

> **Note:** The `client` directory provided in this repository is solely for demonstration purposes, showcasing a sample implementation. The main concern and primary innovation of this project reside entirely within the AVL tree services.

---

## 🎯 Key Features

- **$O(\log N)$ Scalability:** Key generation and rotation scale logarithmically, enabling massive group chats with minimal computational overhead.
- **Guaranteed Cryptographic Secrecy:**
  - **Backward Secrecy:** New users receive fresh keys and cannot decrypt historical messages.
  - **Forward Secrecy:** Departing users have their keys pruned and cannot decrypt future messages.
- **Localized Rekeying:** The tree smartly updates only the affected branches (path to root) during join/leave events, avoiding full-tree re-hashes.

## 🏗️ Core Services

### `avl-tree-group-service`
This is one of the primary backend services powering the logical key hierarchy. 

- **Role:** Handles real-time group management, AVL tree construction, event-driven socket communication, and cryptographic persistence.
- **Stack:** Node.js, Express, Socket.IO, TypeScript, MongoDB (Mongoose).
- **Core Primitives:** Native Node `crypto` (`AES-256-CBC` for payload encryption, `HMAC-SHA256` for key derivation).

#### Architecture Documentation
For deep technical dives into how the core service works, please review the detailed architecture documents located inside the `avl-tree-group-service` directory:

1. **[AVL Tree Architecture Theory](./avl-tree-group-service/AVL_TREE_ARCHITECTURE.md)**: Explains the mathematical theory behind using an AVL Tree for cryptographic key hierarchies.
2. **[Data Flow & Lifecycle](./avl-tree-group-service/DATA_FLOW.md)**: Traces the complete lifecycle of a user (Join, Message, Leave) through the system layers and details the secrecy properties.
3. **[High-Level Design (HLD)](./avl-tree-group-service/HLD.md)**: Covers the multi-portal system architecture, core components, and non-functional requirements.
4. **[Low-Level Design (LLD)](./avl-tree-group-service/LLD.md)**: Covers module responsibilities, database schemas, and step-by-step algorithms.

## 🚀 Getting Started

To get the core backend service running locally:

### Prerequisites
- Node.js (v18+)
- MongoDB instance (local or Atlas)

### Installation

1. Clone the repository and navigate to the backend service directory:
   ```bash
   cd avl-tree-group-service
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up your environment variables by creating a `.env` file in the `avl-tree-group-service` directory:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/avl-secure-chat
   CLIENT_URL=your-client-side-url
   DB_NAME=your-database-name
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

The backend server will start listening on the specified port, initializing the REST APIs and the Socket.IO event listeners.

## 🔒 Security Note

In this specific implementation, the AVL Tree calculation and message encryption/decryption are performed strictly on the **server-side** to provide a seamless Web and Admin experience. This enforces mathematical secrecy rules without leaking plaintext to broadcast channels.
