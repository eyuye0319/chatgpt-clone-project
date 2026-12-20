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

// Including the password hash: only for checking the current password
const findByIdWithHash = async (id) => {
  const [rows] = await db.query(
    "SELECT id, name, email, password_hash FROM users WHERE id = ?",
    [id]
  );
  return rows[0];
};

const updatePassword = async (id, passwordHash) => {
  await db.query("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, id]);
};

// Deletes the account and everything in it, all or nothing: its chats (with
// their messages and files, see the ON DELETE CASCADE in schema.sql), its
// projects, and the user (with its logins and reset links).
const removeWithData = async (id) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query("DELETE FROM chats WHERE user_id = ?", [id]);
    await connection.query("DELETE FROM projects WHERE user_id = ?", [id]);
    await connection.query("DELETE FROM users WHERE id = ?", [id]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

module.exports = { create, findByEmail, findByIdWithHash, updatePassword, removeWithData };
