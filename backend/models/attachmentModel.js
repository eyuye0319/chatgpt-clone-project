// All SQL for the attachments table lives in this file.
// Each file has a random access_key. The browser loads a file with
// <img src=".../attachments/:id?key=...">, which cannot send the X-Client-Id
// header, so the key in the URL is what keeps other people's files private.
const crypto = require("crypto");
const db = require("../config/db");

// 16 random bytes → 22 characters, impossible to guess
const newAccessKey = () => crypto.randomBytes(16).toString("base64url");

// Save files for one message.
// files: [{ name, mimeType, buffer }] → returns [{ id, name, mimeType, key }]
const createMany = async (conversationId, files) => {
  const saved = [];
  for (const file of files) {
    const key = newAccessKey();
    const [result] = await db.query(
      "INSERT INTO attachments (conversation_id, name, mime_type, data, access_key) VALUES (?, ?, ?, ?, ?)",
      [conversationId, file.name, file.mimeType, file.buffer, key]
    );
    saved.push({ id: result.insertId, name: file.name, mimeType: file.mimeType, key });
  }
  return saved;
};

// File info (without the file bytes) for many messages at once.
// Returns { conversationId: [{ id, name, mimeType, key }] }
const findInfoByConversationIds = async (conversationIds) => {
  if (conversationIds.length === 0) return {};

  const [rows] = await db.query(
    "SELECT id, conversation_id, name, mime_type, access_key FROM attachments WHERE conversation_id IN (?) ORDER BY id ASC",
    [conversationIds]
  );

  const byConversation = {};
  for (const row of rows) {
    byConversation[row.conversation_id] ??= [];
    byConversation[row.conversation_id].push({
      id: row.id,
      name: row.name,
      mimeType: row.mime_type,
      key: row.access_key,
    });
  }
  return byConversation;
};

// One file including its bytes, or undefined (also when the key is wrong).
// Files saved before keys existed have none and cannot be opened.
const findByIdAndKey = async (id, key) => {
  const [rows] = await db.query(
    "SELECT id, name, mime_type, data FROM attachments WHERE id = ? AND access_key = ?",
    [id, key]
  );
  return rows[0];
};

// The images (not PDFs) in one browser's chats, newest first, with the chat
// each belongs to. Used by the "Images" gallery. File bytes are not included.
const findImages = async (ownerId, limit = 200) => {
  const [rows] = await db.query(
    `SELECT a.id, a.name, a.mime_type, a.access_key, a.created_at,
            ch.id AS chat_id, ch.title AS chat_title
     FROM attachments a
     JOIN conversations c ON c.id = a.conversation_id
     JOIN chats ch ON ch.id = c.chat_id
     WHERE ch.owner_id = ? AND a.mime_type LIKE 'image/%'
     ORDER BY a.id DESC
     LIMIT ?`,
    [ownerId, limit]
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    mimeType: row.mime_type,
    key: row.access_key,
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
  findByIdAndKey,
  findImages,
  findFilesByConversationId,
};
