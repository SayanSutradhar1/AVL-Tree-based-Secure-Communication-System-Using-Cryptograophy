# Data Flow — User Lifecycle

> This document traces every stage of a user's lifecycle through the system's
> layered architecture: **Client → Transport (REST/WS) → Routes → Controllers
> → Services → lib (AVLTree + cryptoEngine)**.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                        CLIENT                           │
│            (HTTP fetch / Socket.IO client)              │
└──────────────────┬──────────────────┬───────────────────┘
                   │ REST             │ WebSocket
        ┌──────────▼──────┐  ┌────────▼────────┐
        │     Routes      │  │   chatSocket.ts  │
        │  groupRoutes.ts │  │ (Socket.IO events)│
        │ messageRoutes.ts│  └────────┬─────────┘
        └──────────┬──────┘           │
                   │                  │
        ┌──────────▼──────────────────▼────────┐
        │           Controllers                │
        │  groupController  messageController  │
        └──────────────────┬───────────────────┘
                           │
        ┌──────────────────▼───────────────────┐
        │              Services                │
        │   groupService       messageService  │
        └──────┬───────────────────┬───────────┘
               │                   │
     ┌─────────▼────────┐  ┌───────▼──────────┐
     │  lib/avl/        │  │ lib/crypto/      │
     │  AVLTree.ts      │  │ cryptoEngine.ts  │
     │  (key hierarchy) │  │ (AES-256-CBC,    │
     │                  │  │  HMAC-SHA256)    │
     └──────────────────┘  └──────────────────┘
```

---

## Stage 1 — Create Group

A group is an isolated `AVLTree` instance. No users exist yet.

```mermaid
sequenceDiagram
    participant C  as Client
    participant R  as groupRoutes.ts
    participant GC as groupController
    participant GS as groupService
    participant T  as AVLTree (new)

    C->>R: POST /api/groups  { name? }
    R->>GC: createGroup(req, res)
    GC->>GS: groupService.createGroup(name)
    GS->>T: new AVLTree()
    T-->>GS: tree instance (root = null, groupKey = 0x000…)
    GS-->>GC: GroupRecord { groupId, name, tree, members: Set() }
    GC-->>C: 201 GroupSnapshot { groupId, tree: null, groupKey, logs }
```

**Layer responsibilities**

| Layer | Action |
|-------|--------|
| `groupRoutes` | Parses `POST /api/groups`, delegates to controller |
| `groupController.createGroup` | Calls service, serialises snapshot, returns 201 |
| `groupService.createGroup` | Allocates `crypto.randomUUID()` as `groupId`, instantiates `AVLTree`, stores in `Map` |
| `AVLTree` constructor | Initialises `root = null`; `groupKey` getter returns `Buffer.alloc(32)` until first rekey |

---

## Stage 2 — User Joins Group

User joins over **Socket.IO** (real-time path).  
The same logic is also available via `POST /api/groups/:id/join` (REST path).

```mermaid
sequenceDiagram
    participant C   as Client
    participant SK  as chatSocket.ts
    participant GS  as groupService
    participant T   as AVLTree
    participant CE  as cryptoEngine

    C->>SK: emit("group:join", { groupId, userId })
    SK->>GS: groupService.addUser(groupId, userId)
    GS->>T: tree.insert(userId)

    rect rgb(30, 50, 80)
        Note over T: AVL Insertion (users-at-leaves only)
        T->>T: findInsertionLeaf() — target lightest subtree
        T->>T: create AVLNode(userId, isLeaf=true)
        T->>T: create AVLNode(null,   isLeaf=false)  ← new internal KEK node
        T->>T: wire: internal.left=targetLeaf, internal.right=newLeaf
        T->>T: rebalanceUpward() — AVL rotations as needed
    end

    rect rgb(30, 60, 40)
        Note over T,CE: Localized Rekeying
        T->>CE: generateKey() — new random key for the NEW leaf only
        T->>CE: deriveKey(leftKey, rightKey) — HMAC-SHA256 only for internal nodes on path to root
        Note over T: root.nodeKey = new group master key
    end

    T-->>GS: updated tree
    GS-->>SK: GroupRecord (members updated)
    SK->>SK: socket.join("group:<groupId>")
    SK-->>C: broadcast to room → emit("group:updated", GroupSnapshot)
```

**Key derivation chain after insertion (3 users example)**

```
         [Root — new groupKey]
          K = HMAC(K_L, K_R)
         /                   \
   [Internal KEK]        [Leaf: User C]
    K_L = HMAC(K_A, K_B)   K_R (random)
     /         \
[Leaf: User A] [Leaf: User B]
  K_A (random)   K_B (random)
```

> Every join adds a **single** new random leaf key and locally re-derives the chain up to the root →  
> the new member cannot recover any previous group key (**backward secrecy**).

---

## Stage 3 — User Sends a Message

Messages are sent and broadcast **encrypted only**. Plaintext never leaves the
server in broadcast form.

```mermaid
sequenceDiagram
    participant C    as Sender Client
    participant SK   as chatSocket.ts
    participant GS   as groupService
    participant MS   as messageService
    participant CE   as cryptoEngine
    participant Room as All Room Members

    C->>SK: emit("message:send", { groupId, userId, message })
    SK->>GS: groupService.getGroup(groupId)
    GS-->>SK: GroupRecord (validates sender is a member)
    SK->>MS: messageService.encrypt(groupId, message)
    MS->>GS: groupService.getGroup(groupId) → group.tree.groupKey
    MS->>CE: encryptMessage(message, groupKey)
    CE->>CE: iv = crypto.randomBytes(16)
    CE->>CE: AES-256-CBC encrypt(message, groupKey, iv)
    CE-->>MS: EncryptedPayload { iv, encryptedData }
    MS-->>SK: EncryptedPayload
    SK-->>Room: broadcast emit("message:received", { messageId, sender, encryptedPayload, time })
```

**What each member receives:**

```json
{
  "messageId": "uuid",
  "groupId":   "uuid",
  "sender":    "alice",
  "encryptedPayload": {
    "iv":            "a3f1…",
    "encryptedData": "9bc4…"
  },
  "time": "11:23:45 PM"
}
```

Only the ciphertext is broadcast. Each client must explicitly request decryption.

---

## Stage 4 — Another User Reads the Message

Decryption is **per-socket** — the server sends plaintext only to the
requesting client, not to the room.

```mermaid
sequenceDiagram
    participant C   as Reader Client
    participant SK  as chatSocket.ts
    participant MS  as messageService
    participant CE  as cryptoEngine

    C->>SK: emit("message:decrypt", { groupId, messageId, encryptedPayload })
    SK->>MS: messageService.decrypt(groupId, encryptedPayload)
    MS->>MS: groupService.getGroup(groupId) → group.tree.groupKey
    MS->>CE: decryptMessage(encryptedPayload, groupKey)
    CE->>CE: AES-256-CBC decrypt(encryptedData, groupKey, iv)
    CE-->>MS: plaintext string
    MS-->>SK: plaintext
    SK-->>C: emit("message:decrypted", { messageId, decryptedText })
    Note over C: Only this socket receives the plaintext
```

> ⚠️ If the group was rekeyed (someone joined/left) after the message was sent,
> decryption **will fail** — the group key has changed. This is by design.
> Clients must cache decrypted plaintext locally for persistent access.

---

## Stage 5 — User Leaves Group

```mermaid
sequenceDiagram
    participant C    as Leaving Client
    participant SK   as chatSocket.ts
    participant GS   as groupService
    participant T    as AVLTree
    participant CE   as cryptoEngine
    participant Room as Remaining Members

    C->>SK: emit("group:leave", { groupId, userId })
    SK->>GS: groupService.removeUser(groupId, userId)
    GS->>T: tree.delete(userId)

    rect rgb(30, 50, 80)
        Note over T: AVL Deletion (users-at-leaves only)
        T->>T: findLeaf(root, userId)
        T->>T: sibling takes parent's (KEK) place — parent node collapsed
        T->>T: rebalanceUpward(grandParent) — AVL rotations as needed
    end

    rect rgb(30, 60, 40)
        Note over T,CE: Localized Rekeying
        Note over T,CE: (No existing leaves are randomised)
        T->>CE: deriveKey(l, r) — KEK re-derivation upward to the root
        Note over T: root.nodeKey = new group master key
    end

    T-->>GS: updated tree
    GS-->>SK: { group, dissolved: false }
    SK->>SK: socket.leave("group:<groupId>")
    SK-->>Room: broadcast emit("group:updated", GroupSnapshot)
    Note over Room: New groupKey — departed user cannot derive it (forward secrecy)
```

> After leaving, the user's leaf key is gone from the tree. Because the
> internal KEK keys are newly derived **upward along the path to the root**,
> the departed user cannot compute any intermediate or root key →
> **forward secrecy** is enforced.

---

## Stage 6 — Group Dissolution

Triggered automatically when the **last member leaves**, or manually via
`DELETE /api/groups/:id`.

```mermaid
sequenceDiagram
    participant C    as Last Member
    participant SK   as chatSocket.ts
    participant GS   as groupService
    participant Room as (empty room)

    C->>SK: emit("group:leave", { groupId, userId })
    SK->>GS: groupService.removeUser(groupId, userId)
    GS->>GS: group.members.size === 0 → groups.delete(groupId)
    GS-->>SK: { group: null, dissolved: true }
    SK->>SK: socket.leave("group:<groupId>")
    SK-->>Room: emit("group:dissolved", { groupId })
    Note over GS: GroupRecord removed from Map — AVLTree GC'd
```

---

## End-to-End Layer Summary

| Lifecycle Event | Transport | Route | Controller | Service | lib |
|----------------|-----------|-------|------------|---------|-----|
| Create group | REST | `POST /api/groups` | `createGroup` | `groupService.createGroup` | `new AVLTree()` |
| Join group | WS / REST | `group:join` / `POST …/join` | `joinGroup` | `groupService.addUser` | `AVLTree.insert` (local rekey) |
| Send message | WS | `message:send` | _(inline socket)_ | `messageService.encrypt` | `cryptoEngine.encryptMessage` |
| Read message | WS | `message:decrypt` | _(inline socket)_ | `messageService.decrypt` | `cryptoEngine.decryptMessage` |
| Leave group | WS / REST | `group:leave` / `POST …/leave` | `leaveGroup` | `groupService.removeUser` | `AVLTree.delete` (local rekey) |
| Dissolve group | WS (auto) / REST | `group:leave` / `DELETE …` | `deleteGroup` | `groupService.deleteGroup` | Tree GC'd |

---

## Secrecy Properties — Data Flow Perspective

```
              JOIN                         LEAVE
               │                            │
  ─────────────▼────────────────────────────▼──────────────────────▶ time
               │                            │
  [Epoch N]    │       [Epoch N+1]          │       [Epoch N+2]
  old groupKey │       new groupKey         │       new groupKey
  ─────────────┘       ────────────┬────────┘       ─────────────
                        ▲          │          ▲
                        │          │          │
               New member          │   Departed member
               cannot read         │   cannot read
               Epoch N messages    │   Epoch N+2 messages
               (Backward Secrecy)  │   (Forward Secrecy)
                                   │
                        Messages in Epoch N+1
                        readable by all members
                        present during that epoch
```
