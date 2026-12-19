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

// All attached images (not PDFs), newest first, with the chat each belongs to.
// Used by the "Images" gallery. File bytes are not included.
const findImages = async (limit = 200) => {
  const [rows] = await db.query(
    `SELECT a.id, a.name, a.mime_type, a.created_at,
            ch.id AS chat_id, ch.title AS chat_title
     FROM attachments a
     JOIN conversations c ON c.id = a.conversation_id
     JOIN chats ch ON ch.id = c.chat_id
     WHERE a.mime_type LIKE 'image/%'
     ORDER BY a.id DESC
     LIMIT ?`,
    [limit]
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    mimeType: row.mime_type,
    createdAt: row.created_at,
    chatId: row.chat_id,
    chatTitle: row.chat_title,
  }));
};

// The files of one message, with their bytes, to send them to Gemini again
// ("Regenerate"). Returns [{ mimeType, buffer }]
const findFilesByConversationId = async (conversationId) => {
  const [rows] = await db.query(
    "SELECT name, mime_type, data FROM attachments WHERE conversation_id = ? ORDER BY id ASC",
    [conversationId]
  );
  return rows.map((row) => ({
    name: row.name,
    mimeType: row.mime_type,
    buffer: row.data,
  }));
};

module.exports = {
  createMany,
  findInfoByConversationIds,
  findById,
  findImages,
  findFilesByConversationId,
};
