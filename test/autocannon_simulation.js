const autocannon = require("autocannon");
const http = require("http");
const fs = require("fs");
const path = require("path");
const mongoose = require("../avl-tree-group-service/node_modules/mongoose");

// Port and URL Configurations
const AUTH_SERVICE_URL = "http://localhost:5050";
const GROUP_SERVICE_URL = "http://localhost:5000";

// Helper to execute simple HTTP POST requests
function postJSON(url, path, body, token = null) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const parsedUrl = new URL(url);
    
    const headers = {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(data),
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port,
      path: path,
      method: "POST",
      headers: headers,
    };

    const req = http.request(options, (res) => {
      let responseBody = "";
      res.on("data", (chunk) => (responseBody += chunk));
      res.on("end", () => {
        try {
          const json = JSON.parse(responseBody);
          if (res.statusCode >= 400) {
            reject(new Error(json.error || `HTTP ${res.statusCode}`));
          } else {
            resolve(json);
          }
        } catch (e) {
          reject(new Error(`Failed to parse response: ${responseBody}`));
        }
      });
    });

    req.on("error", (err) => reject(err));
    req.write(data);
    req.end();
  });
}

async function runSimulation() {
  console.log("==================================================================");
  console.log("🚀 Starting AVL Secure System Autocannon Reliability Simulation");
  console.log("==================================================================\n");

  // Load environment variables from avl-tree-group-service/.env
  const envPath = path.join(__dirname, "../avl-tree-group-service/.env");
  let env = {};
  try {
    const envContent = fs.readFileSync(envPath, "utf8");
    envContent.split(/\r?\n/).forEach((line) => {
      const parts = line.split("=");
      if (parts.length >= 2) {
        const key = parts[0].trim();
        const val = parts.slice(1).join("=").trim();
        if (key && val) env[key] = val;
      }
    });
  } catch (err) {
    console.warn("⚠️ Warning: Could not read .env file for MongoDB connection:", err.message);
  }

  const mongoUri = env.MONGODB_URI || "mongodb://127.0.0.1:27017/avl-secure-chat";
  const dbName = env.DB_NAME || "avl-tree-db-test";

  console.log(`🔌 Connecting to MongoDB at ${mongoUri.replace(/:([^:@]+)@/, ":***@")} (DB: ${dbName})...`);
  await mongoose.connect(mongoUri, { dbName });
  console.log("💾 Connected successfully to MongoDB.\n");

  const userSchema = new mongoose.Schema({
    username: String,
    email: String,
    groups: [mongoose.Schema.Types.ObjectId],
  }, { timestamps: true });

  const User = mongoose.models.User || mongoose.model("User", userSchema);

  const randSuffix = Math.floor(Math.random() * 100000);
  
  // Create 1500 stress users in MongoDB
  console.log(`[Step 0] Pre-generating 1500 stress users in DB...`);
  const usersToInsert = [];
  const userIds = [];
  for (let i = 0; i < 1500; i++) {
    const id = new mongoose.Types.ObjectId();
    userIds.push(id.toString());
    usersToInsert.push({
      _id: id,
      username: `stressuser_${randSuffix}_${i}`,
      email: `stressuser_${randSuffix}_${i}@example.com`,
      groups: [],
    });
  }
  await User.insertMany(usersToInsert);
  console.log(`✅ Pre-generated 1500 users successfully in DB.\n`);

  const testUser = {
    username: `simuser_${randSuffix}`,
    email: `simuser_${randSuffix}@example.com`,
    password: "Password123!",
  };

  let token = "";
  let userId = "";
  let groupId = "";

  try {
    // 1. Authenticate by Registering/Logging In a simulation owner
    console.log(`[Step 1] Registering simulation owner: ${testUser.username}...`);
    const regRes = await postJSON(AUTH_SERVICE_URL, "/api/auth/register", testUser);
    token = regRes.token;
    userId = regRes.userId;
    console.log(`✅ Owner registered successfully. UserID: ${userId}\n`);

    // 2. Create a test group
    console.log(`[Step 2] Creating a test group for simulation...`);
    const groupRes = await postJSON(GROUP_SERVICE_URL, "/api/groups", {
      name: `Simulated Stress Group ${randSuffix}`,
      userId: userId,
    });
    groupId = groupRes.groupId;
    console.log(`✅ Group created successfully. GroupID: ${groupId}\n`);

    // 3. Configure and start Autocannon load test
    console.log(`[Step 3] Launching Autocannon simulation...`);
    console.log(`🔥 Simulating 50 concurrent connections targeting AVL Tree Joins for 10 seconds...\n`);

    const instance = autocannon({
      url: GROUP_SERVICE_URL,
      connections: 50,
      duration: 10, // Run for 10 seconds
      pipelining: 1,
      requests: [
        {
          method: "POST",
          path: `/api/groups/${groupId}/join`,
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
          },
          setupRequest: (req) => {
            const id = userIds[Math.floor(Math.random() * userIds.length)];
            req.body = JSON.stringify({ userId: id });
            return req;
          },
        },
      ],
    }, (err, results) => {
      console.log("\n🧹 Cleaning up stress users from DB...");
      User.deleteMany({ username: { $regex: `^stressuser_${randSuffix}_` } })
        .then(() => mongoose.disconnect())
        .then(() => {
          console.log("✅ Cleaned up and disconnected from MongoDB.\n");
          
          if (err) {
            console.error("❌ Autocannon encountered an error:", err);
            return;
          }
          
          console.log("==================================================================");
          console.log("📊 Autocannon Load Simulation Results");
          console.log("==================================================================");
          console.log(`Duration: ${results.duration} seconds`);
          console.log(`Total Requests: ${results.requests.total}`);
          console.log(`Total Throughput: ${results.throughput.total} bytes`);
          console.log(`Average Latency: ${results.latency.average} ms`);
          console.log(`Max Latency: ${results.latency.max} ms`);
          console.log(`Errors (Non-2xx status): ${results.errors + results.non2xx}`);
          console.log(`Request rate (Avg): ${results.requests.average} req/sec`);
          console.log("==================================================================\n");

          if (results.errors + results.non2xx === 0) {
            console.log("✅ Reliability Verification: Passed! Zero connection errors under concurrent AVL Tree operations.");
          } else {
            console.log("⚠️ Reliability Verification: Warning! Server returned errors under load. Inspect logs for capacity bounds.");
          }
        })
        .catch(cleanupErr => {
          console.error("❌ Error during stress user cleanup:", cleanupErr.message);
        });
    });

    autocannon.track(instance, { renderProgressBar: true });

  } catch (error) {
    console.error("❌ Pre-simulation configuration failed:", error.message);
    try {
      await User.deleteMany({ username: { $regex: `^stressuser_${randSuffix}_` } });
      await mongoose.disconnect();
    } catch (_) {}
    console.log("\n💡 Note: Make sure both your auth-service (port 5050) and group-service (port 5000) are running before executing this script.");
  }
}

runSimulation();
