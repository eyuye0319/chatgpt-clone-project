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

// Get the newest `limit` messages of a chat, returned oldest first
// (without chatId: the newest messages of all chats)
const findRecent = async (limit, chatId = null) => {
  // "?" is a placeholder: mysql2 inserts the value safely (no SQL injection)
  const [rows] = chatId
    ? await db.query(
        "SELECT role, content FROM conversations WHERE chat_id = ? ORDER BY id DESC LIMIT ?",
        [chatId, limit]
      )
    : await db.query(
        "SELECT role, content FROM conversations ORDER BY id DESC LIMIT ?",
        [limit]
      );
  return rows.reverse(); // newest-first → oldest-first
};

// Save one message (optionally inside a chat) and return it with its new id
const create = async (role, content, chatId = null) => {
  const [result] = await db.query(
    "INSERT INTO conversations (chat_id, role, content) VALUES (?, ?, ?)",
    [chatId, role, content]
  );
  return { id: result.insertId, role, content };
};

// Replace the text of a message (used by "Regenerate" for the AI's answer)
const updateContent = async (id, content) => {
  await db.query("UPDATE conversations SET content = ? WHERE id = ?", [
    content,
    id,
  ]);
};

// Delete one message (its attached files are deleted with it: ON DELETE CASCADE)
const remove = async (id) => {
  await db.query("DELETE FROM conversations WHERE id = ?", [id]);
};

module.exports = { findAll, findByChat, findRecent, create, updateContent, remove };
