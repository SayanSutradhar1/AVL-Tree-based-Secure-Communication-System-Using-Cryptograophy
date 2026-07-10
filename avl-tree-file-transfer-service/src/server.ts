import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "http";
import { connectDB } from "./lib/db/connect";
import uploadRoutes from "./routes/uploadRoutes";
import downloadRoutes from "./routes/downloadRoutes";
import { errorHandler } from "./middleware/errorMiddleware";

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: process.env.CLIENT_URL || "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  })
);
app.use(express.json());

// Mount routers
app.use("/api/upload", uploadRoutes);
app.use("/api/download", downloadRoutes);

// Centralized error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5070;

(async () => {
  try {
    // Connect to MongoDB (shares the same database as the group and auth services)
    await connectDB();

    server.listen(PORT, () => {
      console.log(`[FileTransferServer] ✅  Listening on port ${PORT}`);
    });
  } catch (err) {
    console.error("[FileTransferServer] ❌  Fatal startup error:", err);
    process.exit(1);
  }
})();
export default server;
