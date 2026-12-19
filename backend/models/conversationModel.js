// All SQL for the conversations table lives in this file.
// Controllers call these functions instead of writing SQL themselves.
const db = require("../config/db");

// Get every saved message, oldest first
const findAll = async () => {
  const [rows] = await db.query(
    "SELECT id, role, content, created_at FROM conversations ORDER BY id ASC"
  );
  return rows;
};

// Get the messages of one chat, oldest first
const findByChat = async (chatId) => {
  const [rows] = await db.query(
    "SELECT id, role, content, created_at FROM conversations WHERE chat_id = ? ORDER BY id ASC",
    [chatId]
  );
  return rows;
};

// Get the newest `limit` messages, returned oldest first
const findRecent = async (limit) => {
  // "?" is a placeholder: mysql2 inserts the value safely (no SQL injection)
  const [rows] = await db.query(
    "SELECT role, content FROM conversations ORDER BY id DESC LIMIT ?",
    [limit]
  );
  return rows.reverse(); // newest-first → oldest-first
};

// Save one message and return it with its new id
const create = async (role, content) => {
  const [result] = await db.query(
    "INSERT INTO conversations (role, content) VALUES (?, ?)",
    [role, content]
  );
  return { id: result.insertId, role, content };
};

module.exports = { findAll, findByChat, findRecent, create };
