// All SQL for the users table lives in this file.
const db = require("../config/db");

// Returns the new user (without the password hash)
const create = async ({ name, email, passwordHash }) => {
  const [result] = await db.query(
    "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
    [name, email, passwordHash]
  );
  return { id: result.insertId, name, email };
};

// Including the password hash: only for checking a login
const findByEmail = async (email) => {
  const [rows] = await db.query(
    "SELECT id, name, email, password_hash FROM users WHERE email = ?",
    [email]
  );
  return rows[0];
};

module.exports = { create, findByEmail };
