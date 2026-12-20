// 1. Load environment variables from the .env file
require("dotenv").config({ quiet: true });

// 2. Import packages and our own files
const express = require("express");
const cors = require("cors");
const db = require("./config/db");
const setupSchema = require("./db/setupSchema");
const chatRoutes = require("./routes/chatRoutes");
const authRoutes = require("./routes/authRoutes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

// 3. Create the Express application
const app = express();
// Render (and most hosts) put a proxy in front: use the real visitor IP
// in req.ip, for the login rate limit
app.set("trust proxy", 1);
const PORT = process.env.PORT || 3777;

// 4. Middleware (runs on every request, in this order)
// Allow the React app to call this server. Online, CORS_ORIGIN lists the
// allowed frontend addresses (comma separated); locally every origin is allowed.
const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : {}));
// read JSON request bodies into req.body (25 MB: room for attached files as base64)
app.use(express.json({ limit: "25mb" }));

// 5. Routes
app.get("/", (req, res) => {
  res.json({ success: true, message: "ChatGPT Clone backend is running" });
});

app.use("/api/auth", authRoutes); // sign up, log in, log out
app.use("/api/chat", chatRoutes); // all chat URLs start with /api/chat

// 6. Error handling (must come AFTER all routes)
app.use(notFound); // no route matched → 404
app.use(errorHandler); // something threw an error → clean JSON response

// 7. Test the database connection and update its tables, THEN start the server
async function startServer() {
  try {
    await db.query("SELECT 1");
    console.log("Connected to MySQL database");
    await setupSchema(db); // add tables/columns a newer version needs

    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to MySQL:", error.message);
    process.exit(1);
  }
}

startServer();
