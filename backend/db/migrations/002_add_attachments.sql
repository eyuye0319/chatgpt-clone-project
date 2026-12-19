-- Migration 002: files attached to messages (images and PDFs)
-- Run once with:  mysql -u root -p < backend/db/migrations/002_add_attachments.sql

USE chatgpt_clone;

CREATE TABLE IF NOT EXISTS attachments (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,          -- the message the file belongs to
  name            VARCHAR(255) NOT NULL, -- original file name
  mime_type       VARCHAR(100) NOT NULL, -- e.g. image/png, application/pdf
  data            LONGBLOB NOT NULL,     -- the file itself
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_attachments_conversation
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);
