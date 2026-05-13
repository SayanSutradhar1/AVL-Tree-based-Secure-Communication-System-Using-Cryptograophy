# High-Level Design (HLD)

## 1. Introduction & Objective

The **AVL Tree-Based Secure Communication System** is designed to solve the $O(N)$ scalability bottleneck inherent in traditional End-to-End Encrypted (E2EE) group messaging. 

In traditional group E2EE (e.g., Signal Protocol's client-side fanout), adding users requires the sender to encrypt each message $N$ times. This project shifts the cryptographic group-key management to a strict, self-balancing logical hierarchy (an AVL Tree), which allows group events (join/leave) to update the Master Group Key in $O(\log N)$ operations while strictly enforcing both **Forward** and **Backward Secrecy**.

## 2. System Architecture

The system follows a standard 3-tier architecture, heavily optimized for real-time bidirectional communication and cryptographic computations.

```mermaid
graph TD
    subgraph "Presentation Layer"
        U[User React Portal]
        A[Admin React Portal]
    end

    subgraph "Application Layer (Node.js/Express)"
        API[REST APIs]
        WS[Socket.IO Server]
        
        SVC[Services Layer]
        
        subgraph "Core Cryptography"
            AVL[AVL Tree Key Manager]
            CRYPTO[AES/HMAC Engine]
        end
    end

    subgraph "Data Layer"
        DB[(MongoDB)]
    end

    U <-->|HTTP/REST| API
    U <-->|WebSocket| WS
    A <-->|HTTP/REST| API
    A <-->|WebSocket| WS
    
    API --> SVC
    WS --> SVC
    
    SVC --> AVL
    SVC --> CRYPTO
    
    SVC <--> DB
```

## 3. Key Components

### 3.1 Dual-Portal Frontend
* **User Portal:** Built in React. Allows members to join groups, send encrypted messages, and seamlessly handles localized decryption per-socket.
* **Admin Portal:** A diagnostic view implementing a React Flow-based AVL tree visualization. Admins can view the real-time structural state of the groups, observing nodes, tree heights, and the distribution of internal Key Encryption Keys (KEKs).

### 3.2 Application Server
* **REST APIs:** Express.js routes for standard CRUD operations (creating groups, fetching chat history, etc.).
* **Real-time Engine (Socket.IO):** Handles dynamic user presence (joining/leaving) and real-time message broadcasting. Decryption requests are sent through the websocket to avoid broadcasting plaintext.

### 3.3 Cryptographic Engine (The AVL Tree)
* **AVL Tree Data Structure:** A strictly self-balancing binary tree. Users are assigned to leaf nodes. Internal nodes hold Key Encryption Keys (KEKs).
* **Cryptographic Primitives:** 
  * `HMAC-SHA256`: Used for deriving internal KEKs bottom-up.
  * `AES-256-CBC`: Used by the Master Key (the root of the AVL tree) to encrypt actual chat payloads.

### 3.4 Data Persistence
* **MongoDB (via Mongoose):** Persistent storage replacing in-memory maps. It stores User profiles, encrypted Messages, and the complete serialized state of the AVL tree (including internal heights and 32-byte hex keys) so that servers can restart without breaking the cryptographic epoch.

## 4. Key Design Decisions

1. **Server-Side Tree Construction:** The complexity of managing an $O(\log N)$ AVL tree is kept off the client. The backend stores the tree and derives the keys. (Note: In a pure zero-knowledge E2EE system, the tree would be synchronized among clients. In this architecture, the server handles tree mathematics but ensures strict mathematical backward/forward secrecy is enforced).
2. **Localized Rekeying:** Instead of rebuilding or re-randomizing the entire tree on every join/leave, the system localizes updates. Only the direct path from the affected leaf to the root is re-derived. This guarantees minimum computational overhead while preserving secrecy constraints.
3. **Epoch Tracking:** Groups maintain a `keyEpoch` that increments on every join or leave. Messages are stamped with the epoch they were encrypted in. If a client attempts to decrypt an old message with a newer group key, the system correctly identifies the epoch mismatch and fails gracefully, ensuring past secrecy.

## 5. Non-Functional Requirements
* **Scalability:** Key rotation scales at $O(\log N)$. Even in a group of 1,000,000 users, generating a new master key takes around ~20 HMAC operations.
* **Security:** Backward Secrecy (new users cannot read old messages) and Forward Secrecy (departing users cannot read future messages) are mathematically enforced by the tree's derivation paths.
* **Availability:** MongoDB persists the AVL tree's structural and cryptographic state so that the chat state survives process restarts.
