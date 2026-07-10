import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import authRoutes from "./routes/authRoutes";

const app = express();

// ─── Middleware ──────────────────────────────────────────────────────────────

const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

app.use(
  cors({
    origin: [clientUrl, "http://localhost:5173", "http://127.0.0.1:5173"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  })
);
app.use(express.json());

// ─── Routes ──────────────────────────────────────────────────────────────────

app.use("/api/auth", authRoutes);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "OK", service: "auth-service" });
});

// ─── Bootstrap ───────────────────────────────────────────────────────────────

const PORT = process.env.PORT ?? 5050;
const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "test";

if (!MONGODB_URI) {
  console.error("[server] ❌  MONGODB_URI env variable is missing!");
  process.exit(1);
}

(async () => {
  try {
    // Connect to MongoDB
    console.log("[server] 🔌  Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI, {
      dbName: DB_NAME,
    });
    console.log("[server] 💾  Connected to MongoDB database:", DB_NAME);

    // Start HTTP server
    app.listen(PORT, () => {
      console.log(`[server] ✅  Auth Service listening on port ${PORT}`);
    });
  } catch (err) {
    console.error("[server] ❌  Fatal startup error:", err);
    process.exit(1);
  }
})();
