# Dockerization & Microservice Architecture Design

This document details the microservice architecture patterns and Docker configuration for the **AVL Tree-Based Secure Communication System**. 

---

## 1. Microservice Pattern Overview

The backend is decomposed into three specialized, decoupled microservices. Each service executes in its own container, managing its specific domain concerns, exposing targeted endpoints, and sharing a common MongoDB database cluster.

```
                          ┌───────────────────────┐
                          │   Client Web App      │
                          │   (React / Vite)      │
                          └───────────┬───────────┘
                                      │
          ┌───────────────────────────┼───────────────────────────┐
          │ (REST Requests)           │ (REST / WebSockets)       │ (REST / Binary Upload)
          ▼                           ▼                           ▼
┌───────────────────┐       ┌───────────────────┐       ┌───────────────────┐
│   Auth Service    │       │   Group Service   │       │   File Service    │
│    (Port 5050)    │       │    (Port 5000)    │       │    (Port 5070)    │
└─────────┬─────────┘       └─────────┬─────────┘       └─────────┬─────────┘
          │                           │                           │
          │                           │ (Trigger Group Rekey)     │
          │                           ├──────────────────────────►│
          │                           │◄──────────────────────────┤
          │                           │ (Session Key Rotation)    │
          ▼                           ▼                           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          Shared MongoDB Cluster                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### 1.1 Microservice Directory & System Roles

1. **Authentication Service (`avl-tree-auth-service`):**
   - **Role:** Handles user registration, credentials hashing (via `bcryptjs`), and token creation (via `jsonwebtoken`).
   - **Port:** `5050`
2. **Group Communication & AVL Tree Service (`avl-tree-group-service`):**
   - **Role:** Reconstructs, mutates, and serializes the logical AVL Tree state. Exposes REST APIs for group control and manages bidirectional real-time messages/decryption over WebSockets (Socket.IO).
   - **Port:** `5000`
3. **Chunk-Based File Transfer Service (`avl-tree-file-transfer-service`):**
   - **Role:** Manages secure chunk uploading, storage encryption (AES-256-GCM), streaming decryption/merging, and upload-time group member snapshotting.
   - **Port:** `5070`
4. **Client Application (`client`):**
   - **Role:** React application that provides the user and admin views, including the interactive React Flow chart visualizing the AVL tree. Runs locally in dev mode.

---

## 2. Microservice Communication Patterns

### 2.1 Event-Driven Key Synchronizations
Due to E2EE forward and backward secrecy constraints, changes in group membership must synchronize key envelopes inside the File Transfer Service:
- **Join/Leave Event:** Triggered on **Group Service**.
- **Group Key Rotation:** The AVL Tree balances itself and generates a new root group key.
- **Rekey Notification:** The Group Service issues a POST request to `/api/upload/group/:groupId/rekey` on the **File Transfer Service**.
- **Envelope Update:** The File Transfer Service decrypts the symmetric `fileKey` for any active upload session in that group using the old group key and re-encrypts it with the new group key.

### 2.2 Shared Database Pattern
The services connect to the same MongoDB database, enabling:
- Consistent lookup of group states and user accounts.
- Direct read of group AVL states inside the File Transfer Service download middleware to execute the $O(\log N)$ Forward Secrecy validation.

---

## 3. Docker Configurations

### 3.1 Multi-Stage Dockerfiles
All backend services share a uniform, highly optimized **Multi-Stage Dockerfile** structure. This design separates the compilation environment from the final execution runtime to ensure lightweight, secure container images.

Example Dockerfile template:
```dockerfile
# Stage 1: Build stage (heavyweight compiler environment)
FROM node:20-alpine AS builder
WORKDIR /usr/src/app

# Install dependencies (including typescript and dev tools)
COPY package*.json ./
RUN npm install

# Copy source and build Javascript artifacts
COPY . .
RUN npm run build

# Stage 2: Production runtime stage (lightweight, minimal container)
FROM node:20-alpine
WORKDIR /usr/src/app

# Security Hardening: Ensure directories belong to non-root node user
RUN chown node:node /usr/src/app
USER node

# Install only runtime/production dependencies (excludes typescript and compilers)
COPY --chown=node:node package*.json ./
RUN npm install --omit=dev

# Copy only the compiled build files
COPY --chown=node:node --from=builder /usr/src/app/dist ./dist

EXPOSE <PORT>
CMD ["npm", "start"]
```

### Benefits of the Multi-Stage Design
- **Minimized Image Size:** Excludes TypeScript compilers, source files, and development packages from the final image, reducing size from ~500MB to ~150MB.
- **Improved Security:** The container executes strictly under the non-privileged `node` user account instead of `root`, protecting the host system from potential container escapes.
- **Reduced Attack Surface:** Eliminates shell utilities and dev tools that attackers could leverage during a compromised execution.

---

## 4. Multi-Container Orchestration (`docker-compose.yaml`)

The root directory contains the `docker-compose.yaml` file, orchestration mappings, and internal networking routes:

```yaml
services:
  # 1. Authentication Service
  auth-service:
    build:
      context: ./avl-tree-auth-service
      dockerfile: Dockerfile
    container_name: avl-secure-chat-auth
    restart: unless-stopped
    ports:
      - "5050:5050"
    env_file:
      - ./avl-tree-auth-service/.env

  # 2. Group Communication & AVL Tree Management Service
  group-service:
    build:
      context: ./avl-tree-group-service
      dockerfile: Dockerfile
    container_name: avl-secure-chat-group
    restart: unless-stopped
    ports:
      - "5000:5000"
    env_file:
      - ./avl-tree-group-service/.env
    environment:
      # Route internal traffic using docker DNS resolution
      - FILE_TRANSFER_SERVICE_URL=http://file-transfer-service:5070

  # 3. Chunk-Based Secure File Transfer Service
  file-transfer-service:
    build:
      context: ./avl-tree-file-transfer-service
      dockerfile: Dockerfile
    container_name: avl-secure-chat-file
    restart: unless-stopped
    ports:
      - "5070:5070"
    env_file:
      - ./avl-tree-file-transfer-service/.env
    environment:
      # Route internal traffic using docker DNS resolution
      - GROUP_SERVICE_URL=http://group-service:5000
```

---

## 5. Operations & Execution Guide

### 5.1 Pre-requisites
Ensure each sub-project has its own configured `.env` file containing MONGODB connection parameters, JWT keys, and CORS permissions.

### 5.2 Commands

* **Build and Start Container Stack (Detached Mode):**
  ```bash
  docker compose up -d --build
  ```
* **Stop Container Stack:**
  ```bash
  docker compose down
  ```
* **View Real-Time Aggregated Logs:**
  ```bash
  docker compose logs -f
  ```
* **Inspect specific service logs:**
  ```bash
  docker compose logs -f avl-secure-chat-file
  ```
* **Force Re-build and Refresh Packages:**
  ```bash
  docker compose up -d --force-recreate --build
  ```
