// All SQL for the conversations table lives in this file.
// Controllers call these functions instead of writing SQL themselves.
const db = require("../config/db");

// Get every message of one browser's chats (ownerId = its X-Client-Id), oldest first
const findAll = async (ownerId) => {
  const [rows] = await db.query(
    `SELECT m.id, m.role, m.content, m.created_at
     FROM conversations m
     JOIN chats c ON c.id = m.chat_id
     WHERE c.owner_id = ?
     ORDER BY m.id ASC`,
    [ownerId]
  );
  return rows;
};

// Get every message of one chat (all versions), oldest first.
// parent_id is the message each one follows (see utils/messageTree.js).
const findByChat = async (chatId) => {
  const [rows] = await db.query(
    "SELECT id, parent_id, role, content, created_at FROM conversations WHERE chat_id = ? ORDER BY id ASC",
    [chatId]
  );
  return rows;
};

// Get one message (with its chat and the message it follows), or undefined
const findById = async (id) => {
  const [rows] = await db.query(
    "SELECT id, chat_id, parent_id, role, content FROM conversations WHERE id = ?",
    [id]
  );
  return rows[0];
};

// Save one message in a chat and return it with its new id.
// parentId: the message it follows (null for a chat's first question).
// "?" is a placeholder: mysql2 inserts the value safely (no SQL injection)
const create = async (role, content, chatId, parentId = null) => {
  const [result] = await db.query(
    "INSERT INTO conversations (chat_id, parent_id, role, content) VALUES (?, ?, ?, ?)",
    [chatId, parentId, role, content]
  );
  return { id: result.insertId, parent_id: parentId, role, content };
};

// Delete one message (its attached files are deleted with it: ON DELETE CASCADE)
const remove = async (id) => {
  await db.query("DELETE FROM conversations WHERE id = ?", [id]);
};

module.exports = {
  findAll,
  findByChat,
  findById,
  create,
  remove,
};
