# AVL Tree Secure Communication System - Authentication Service

This is the microservice responsible for user authentication and management in the AVL Tree-Based Secure Communication System. It handles user registration, secure login with password hashing, email-based OTP verification, and JWT token issuance and validation.

---

## 🎯 Key Responsibilities

1. **User Registration:** Validates input, cleans up duplicate stale accounts, hashes passwords using `bcryptjs`, generates a secure 6-digit OTP, sends it to the user via Nodemailer, and stores the user document as unverified.
2. **OTP Verification:** Validates incoming verification codes against the database, sets the user status to `verified: true`, and issues a JWT token.
3. **Registration Revocation:** Deletes the pending unverified user document if the registration process is canceled or aborted before verification completes.
4. **User Login:** Authenticates credentials using `bcryptjs`. Rejects login attempts for unverified accounts and returns a signed JSON Web Token (JWT) for verified profiles.
5. **Token Verification:** Validates incoming JWTs to verify authenticity and user identity, serving as the secure gateway for downstream services (group and file transfer services).

---

## 🏗️ Technology Stack

- **Runtime:** Node.js
- **Language:** TypeScript
- **Framework:** Express.js
- **Database:** MongoDB via Mongoose
- **Mail Service:** Nodemailer (with Console logging fallback)
- **Security:** `bcryptjs` (Password hashing), `jsonwebtoken` (JWT creation and validation)

---

## 🔌 API Endpoints

### Auth Routes (`/api/auth`)

| Method | Endpoint | Description | Auth Required | Request Body | Response |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **POST** | `/register` | Initiates signup, creates unverified user & sends OTP | No | `{ username, email, password }` | `{ message, userId, email }` |
| **POST** | `/verify-otp` | Validates OTP code, marks user verified & returns JWT | No | `{ userId, otp }` | `{ token, userId, username, email }` |
| **POST** | `/revoke-registration` | Deletes unverified user document | No | `{ userId }` | `{ message }` |
| **POST** | `/login` | Authenticates user & returns JWT (fails if unverified) | No | `{ email, password }` | `{ token, userId, username, email }` |
| **GET** | `/verify` | Verifies JWT token validity | Yes (Bearer Token) | *None* | `{ valid: true, user }` |

### Health Check

- **GET `/health`**: Returns the health status of the service (`{ "status": "OK", "service": "auth-service" }`).

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js (v18+)
- MongoDB running locally or accessible via URI
- SMTP account (Gmail App password or other SMTP server for email notifications)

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

# SMTP Server Configurations (Optional fallback prints OTP to console)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
```

### 4. Running the Service
- **Development Mode:** Run with hot reloading via `nodemon`:
  ```bash
  npm run dev
  ```
- **Production Build:** Build TypeScript to Javascript and run:
  ```bash
  npm run build
  ```
