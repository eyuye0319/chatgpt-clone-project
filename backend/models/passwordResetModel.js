// "Forgot password?" links. The email gets a random token; the database keeps
// only its SHA-256 hash. A link works once, for RESET_MINUTES.
const crypto = require("crypto");
const db = require("../config/db");

const RESET_MINUTES = 30;

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// A new link for a user. Older links of the user stop working.
// Returns the token (it is only in the email).
const create = async (userId) => {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.query("DELETE FROM password_resets WHERE user_id = ?", [userId]);
  await db.query(
    "INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? MINUTE))",
    [userId, hashToken(token), RESET_MINUTES]
  );
  return token;
};

// Sets the new password if the token is valid, all in one transaction:
// the link is used up, and every login of the user ends (a stolen login
// stops working too). Returns the user, or undefined for a wrong, used or
// expired link.
const usePassword = async (token, passwordHash) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT u.id, u.name, u.email
       FROM password_resets r
       JOIN users u ON u.id = r.user_id
       WHERE r.token_hash = ? AND r.expires_at > CURRENT_TIMESTAMP
       FOR UPDATE`,
      [hashToken(token)]
    );
    const user = rows[0];
    if (!user) {
      await connection.rollback();
      return undefined;
    }
    await connection.query("UPDATE users SET password_hash = ? WHERE id = ?", [
      passwordHash,
      user.id,
    ]);
    await connection.query("DELETE FROM password_resets WHERE user_id = ?", [user.id]);
    await connection.query("DELETE FROM sessions WHERE user_id = ?", [user.id]);
    await connection.commit();
    return user;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

// Clean up old links (called now and then)
const removeExpired = async () => {
  await db.query("DELETE FROM password_resets WHERE expires_at <= CURRENT_TIMESTAMP");
};

module.exports = { RESET_MINUTES, create, usePassword, removeExpired };
