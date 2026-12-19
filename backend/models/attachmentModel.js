// All SQL for the attachments table lives in this file.
const db = require("../config/db");

// Save files for one message.
// files: [{ name, mimeType, buffer }] → returns [{ id, name, mimeType }]
const createMany = async (conversationId, files) => {
  const saved = [];
  for (const file of files) {
    const [result] = await db.query(
      "INSERT INTO attachments (conversation_id, name, mime_type, data) VALUES (?, ?, ?, ?)",
      [conversationId, file.name, file.mimeType, file.buffer]
    );
    saved.push({ id: result.insertId, name: file.name, mimeType: file.mimeType });
  }
  return saved;
};

// File info (without the file bytes) for many messages at once.
// Returns { conversationId: [{ id, name, mimeType }] }
const findInfoByConversationIds = async (conversationIds) => {
  if (conversationIds.length === 0) return {};

  const [rows] = await db.query(
    "SELECT id, conversation_id, name, mime_type FROM attachments WHERE conversation_id IN (?) ORDER BY id ASC",
    [conversationIds]
  );

  const byConversation = {};
  for (const row of rows) {
    byConversation[row.conversation_id] ??= [];
    byConversation[row.conversation_id].push({
      id: row.id,
      name: row.name,
      mimeType: row.mime_type,
    });
  }
  return byConversation;
};

// One file including its bytes, or undefined
const findById = async (id) => {
  const [rows] = await db.query(
    "SELECT id, name, mime_type, data FROM attachments WHERE id = ?",
    [id]
  );
  return rows[0];
};

module.exports = { createMany, findInfoByConversationIds, findById };
