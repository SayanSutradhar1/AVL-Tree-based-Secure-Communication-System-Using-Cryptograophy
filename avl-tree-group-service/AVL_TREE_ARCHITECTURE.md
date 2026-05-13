# AVL Tree-Based Secure Communication Architecture

This document explains the core cryptographic architecture of this project and why an **AVL Tree** data structure was chosen over traditional group communication systems.

## 1. The Problem with Traditional Systems

Traditional messaging applications handle 1-to-1 End-to-End Encryption (E2EE) very well (e.g., using the Signal Protocol). However, when it comes to **Group Chats**, traditional architectures face severe scalability and security challenges.

### The "Client-Side Fanout" Problem
In a standard secure group chat with `N` members, when you want to send a message, your client must encrypt that message `N` separate times (once for every user's public key) and upload all `N` ciphertexts. 
- **Cost**: `O(N)` bandwidth and computational overhead.
- **Problem**: This scales terribly. In a group of 1,000 users, every single message requires 1,000 encryption operations on the sender's device.

### The Key Rotation Problem (Secrecy)
If the system instead uses a single "Group Master Key" to solve the bandwidth issue, it introduces a major security flaw: **Key Management**.
- **Backward Secrecy**: When a *new* user joins, they shouldn't be able to decrypt old messages. The Group Key must be changed.
- **Forward Secrecy**: When a user *leaves*, they shouldn't be able to decrypt future messages. The Group Key must be changed.
- **Problem**: How do you securely distribute the *new* Group Key to the remaining 999 users without falling back into the `O(N)` "Client-Side Fanout" trap?

---

## 2. The AVL Tree Solution (Logical Key Hierarchy)

This project introduces a **Tree-Based Key Management System** to solve the `O(N)` scalability bottleneck, specifically utilizing an **AVL Tree**.

### How it Works
1. **Users as Leaves**: Every user in the group is assigned a leaf node at the bottom of the tree with their own random secret key.
2. **Internal Nodes as KEKs**: Internal nodes (Key Encryption Keys) do not belong to users. Their keys are mathematically derived by hashing their two children together: `Key = HMAC-SHA256(LeftChild_Key, RightChild_Key)`.
3. **The Root Node**: The node at the very top of the tree becomes the **Master Group Key**, which is used to encrypt the actual chat messages.

### What Problems Does This Solve?

#### 1. Instant O(log N) Scalability
When a user joins or leaves, the system does not need to compute `N` new keys. Because the tree is hierarchical, changing one leaf node only affects the path from that leaf straight up to the root.
- In a group of 1,000 users, a traditional system takes **1,000 operations** to update the group.
- An AVL Tree system takes roughly **10 operations** (`log₂ 1000 ≈ 10`).

#### 2. Guaranteed Cryptographic Secrecy
Because the Master Key is derived bottom-up:
- **When someone leaves**: Their leaf is deleted. The path to the root is re-hashed without their input. They physically lack the cryptographic material to derive the new Master Key (Forward Secrecy).
- **When someone joins**: The new user is assigned a fresh random leaf key, and only the path to the root is re-hashed. Existing leaves are unaffected. The new user cannot guess the previous keys because they lack the prior state of the internal nodes (Backward Secrecy).

---

## 3. Why specifically an *AVL* Tree?

We could have used a standard Binary Search Tree, but we specifically chose an **AVL Tree**. Why?

In a cryptographic key tree, **Depth = Cost**. 
The deeper a user is in the tree, the more hashing operations it takes to derive the Master Key. If the tree becomes unbalanced (like a linked list), a user at the very bottom would suffer from `O(N)` computational overhead.

An **AVL Tree** is a *strictly self-balancing* data structure. It guarantees that the height difference between any two branches never exceeds 1. 
- **The Result**: By executing mathematical **AVL Rotations** whenever a user joins or leaves, the system forcefully guarantees that the tree remains perfectly shallow. 
- This ensures that key derivation remains strictly `O(log N)` for *every single user*, providing predictable, ultra-fast performance no matter how massive the group chat gets.
