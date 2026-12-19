-- Migration 005: versions of messages ("< 2/3 >" after Regenerate or Edit)
-- Run once with:  mysql -u root -p < backend/db/migrations/005_add_message_versions.sql
-- Nothing is deleted: existing chats become a straight line of messages.

USE chatgpt_clone;

-- parent_id: the message this one follows (NULL = the chat's first question).
-- Regenerate and Edit add a new message with the same parent, so one message
-- can have several versions; the chat shows one path through them.
-- No foreign key on purpose: messages are only deleted with their whole chat.
ALTER TABLE conversations
  ADD COLUMN parent_id INT NULL AFTER chat_id,
  ADD INDEX idx_conversations_parent (parent_id);

-- The last message of the version the chat is showing
ALTER TABLE chats
  ADD COLUMN current_message_id INT NULL AFTER app_id;

-- Existing chats: each message follows the one before it in the same chat
UPDATE conversations AS c
JOIN (
  SELECT id, LAG(id) OVER (PARTITION BY chat_id ORDER BY id) AS previous_id
  FROM conversations
  WHERE chat_id IS NOT NULL
) AS ordered ON ordered.id = c.id
SET c.parent_id = ordered.previous_id;

-- ... and each chat shows its last message (updated_at kept: Recents order stays)
UPDATE chats
SET current_message_id = (
      SELECT MAX(id) FROM conversations WHERE conversations.chat_id = chats.id
    ),
    updated_at = updated_at;
