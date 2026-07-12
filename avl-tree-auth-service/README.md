# AVL Tree Secure Communication System - Authentication Service

This is the microservice responsible for user authentication and management in the AVL Tree-Based Secure Communication System. It handles user registration, secure login with password hashing, and JWT token issuance and validation.

---

## 🎯 Key Responsibilities

1. **User Registration:** Validates input, checks for existing username/email conflicts, hashes passwords using `bcryptjs`, and creates the user profile in MongoDB.
2. **User Login:** Authenticates credentials by comparing input passwords against the database using `bcryptjs`. Returns a signed JSON Web Token (JWT).
3. **Token Verification:** Validates incoming JWTs to verify authenticity and user identity, serving as the secure gateway for downstream services like the group and file transfer services.

---

## 🏗️ Technology Stack

- **Runtime:** Node.js
- **Language:** TypeScript
- **Framework:** Express.js
- **Database:** MongoDB via Mongoose
- **Security:** `bcryptjs` (Password hashing), `jsonwebtoken` (JWT creation and validation)

---

## 🔌 API Endpoints

### Auth Routes (`/api/auth`)

| Method | Endpoint | Description | Auth Required | Request Body |
| :--- | :--- | :--- | :--- | :--- |
| **POST** | `/register` | Registers a new user & logs them in | No | `{ username, email, password }` |
| **POST** | `/login` | Authenticates user & returns JWT | No | `{ email, password }` |
| **GET** | `/verify` | Verifies JWT token validity | Yes (Bearer Token) | *None* |

### Health Check

- **GET `/health`**: Returns the health status of the service (`{ "status": "OK", "service": "auth-service" }`).

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js (v18+)
- MongoDB running locally or accessible via URI

### 2. Installation
Navigate to the auth service directory and install the dependencies:
```bash
cd avl-tree-auth-service
npm install
```

### 3. Environment Configuration
Create a `.env` file in the root of `avl-tree-auth-service/`:
```env
PORT=5050
MONGODB_URI=mongodb://127.0.0.1:27017/avl-secure-chat
DB_NAME=avl-secure-chat
JWT_SECRET=your_jwt_secret_key_here
CLIENT_URL=http://localhost:5173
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
