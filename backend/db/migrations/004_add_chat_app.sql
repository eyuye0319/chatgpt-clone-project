-- Migration 004: remember which app a chat was started with (sidebar "Apps" and "Codex")
-- Run once with:  mysql -u root -p < backend/db/migrations/004_add_chat_app.sql
-- Nothing is deleted: existing chats simply have no app.

USE chatgpt_clone;

-- The app id, e.g. "sql-helper" (NULL = a normal chat).
-- The app's rules live in backend/services/apps.js, not in the database.
ALTER TABLE chats
  ADD COLUMN app_id VARCHAR(50) NULL AFTER project_id;
