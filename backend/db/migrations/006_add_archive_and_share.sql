-- Migration 006: archived chats and shared links
-- Run once with:  mysql -u root -p < backend/db/migrations/006_add_archive_and_share.sql
-- Nothing is deleted: existing chats are not archived and not shared.

USE chatgpt_clone;

ALTER TABLE chats
  -- When the chat was archived (NULL = shown in Recents)
  ADD COLUMN archived_at TIMESTAMP NULL AFTER current_message_id,
  -- Random id in the shared link /share/<token> (NULL = not shared)
  ADD COLUMN share_token VARCHAR(32) NULL AFTER archived_at,
  -- The link shows the chat up to this message: later messages are not shared
  ADD COLUMN shared_message_id INT NULL AFTER share_token,
  ADD UNIQUE INDEX idx_chats_share_token (share_token);
