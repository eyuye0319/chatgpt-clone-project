// Logins ("sessions"). Logging in gives the browser a random token; the
// database keeps only its SHA-256 hash, so a leaked database cannot be used
// to log in. Log out deletes the session at once.
const crypto = require("crypto");
const db = require("../config/db");

const SESSION_DAYS = 30;

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Start a session for a user. Returns the token (shown only this once).
const create = async (userId) => {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.query(
    "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? DAY))",
    [userId, hashToken(token), SESSION_DAYS]
  );
  return token;
};

// The user of a token that has not expired, or undefined
const findUserByToken = async (token) => {
  const [rows] = await db.query(
    `SELECT u.id, u.name, u.email
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP`,
    [hashToken(token)]
  );
  return rows[0];
};

const remove = async (token) => {
  await db.query("DELETE FROM sessions WHERE token_hash = ?", [hashToken(token)]);
};

// Every other login of a user ends (after a password change); the one
// with keepToken stays
const removeOthers = async (userId, keepToken) => {
  await db.query("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", [
    userId,
    hashToken(keepToken),
  ]);
};

// Clean up old logins (called now and then)
const removeExpired = async () => {
  await db.query("DELETE FROM sessions WHERE expires_at <= CURRENT_TIMESTAMP");
};

module.exports = { create, findUserByToken, remove, removeOthers, removeExpired };
