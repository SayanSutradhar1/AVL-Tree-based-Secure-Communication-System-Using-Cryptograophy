import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";

import { connectDB } from "./lib/db/connect";
import { groupService } from "./services/groupService";
import { setIO } from "./lib/socket/ioRef";

import groupRoutes from "./routes/groupRoutes";
import messageRoutes from "./routes/messageRoutes";
import userRoutes from "./routes/userRoutes";
import { initSocketHandlers } from "./lib/socket/chatSocket";

const app = express();
const server = http.createServer(app);

const io = new Server(server, { cors: { origin: "*" } });
setIO(io);

app.use(
  cors({
    origin: process.env.CLIENT_URL!,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  }),
);
app.use(express.json());

app.use("/api/users", userRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/groups", messageRoutes);

initSocketHandlers(io);

// ─── Bootstrap ───────────────────────────────────────────────────────────────

const PORT = process.env.PORT ?? 5000;

(async () => {
  try {
    // 1. Connect to MongoDB
    await connectDB();

    // 2. Hydrate in-memory group cache from DB (restores all AVL trees + keys)
    await groupService.initialize();

    // 3. Start HTTP + WS server
    server.listen(PORT, () => {
      console.log(`[server] ✅  Listening on port ${PORT}`);
    });
  } catch (err) {
    console.error("[server] ❌  Fatal startup error:", err);
    process.exit(1);
  }
})();
