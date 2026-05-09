import mongoose from "mongoose";

/**
 * Establishes a Mongoose connection to MongoDB.
 * Reads MONGODB_URI from environment (set via dotenv in server.ts).
 * Logs connection lifecycle events and throws on initial failure.
 */
export async function connectDB(): Promise<void> {
  const uri =
    process.env.MONGODB_URI ??
    "mongodb://localhost:27017/avl_secure_comm";

  mongoose.connection.on("connected", () =>
    console.log(`[db] ✅  MongoDB connected`)
  );
  mongoose.connection.on("error", (err) =>
    console.error("[db] ❌  MongoDB error:", err)
  );
  mongoose.connection.on("disconnected", () =>
    console.warn("[db] ⚠️   MongoDB disconnected")
  );

  await mongoose.connect(uri,{
    dbName : process.env.DB_NAME!
  });
}
