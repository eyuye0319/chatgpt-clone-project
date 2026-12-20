-- Migration 007: private chats per browser
-- The backend applies this by itself when it starts (db/setupSchema.js), so
-- running it by hand is only needed without that, with:
--   mysql -u root -p < backend/db/migrations/007_add_owners.sql
-- Existing chats and projects get no owner (NULL), so no browser sees them any
-- more. They are not deleted.

USE chatgpt_clone;

-- The browser that made the chat/project (its X-Client-Id); only it sees it
ALTER TABLE chats ADD COLUMN owner_id VARCHAR(64) NULL AFTER shared_message_id;
ALTER TABLE chats ADD INDEX idx_chats_owner (owner_id);
ALTER TABLE projects ADD COLUMN owner_id VARCHAR(64) NULL AFTER name;
ALTER TABLE projects ADD INDEX idx_projects_owner (owner_id);

-- Random key in each file's URL, because <img src> cannot send a header
ALTER TABLE attachments ADD COLUMN access_key VARCHAR(32) NULL AFTER data;
