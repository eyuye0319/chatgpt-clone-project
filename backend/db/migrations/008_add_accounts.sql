-- Migration 008: accounts with email and password
-- The backend applies this by itself when it starts (db/setupSchema.js), so
-- running it by hand is only needed without that, with:
--   mysql -u root -p < backend/db/migrations/008_add_accounts.sql
-- Chats made before accounts keep their browser id (owner_id): they move
-- into an account when someone signs up or logs in from that browser.

USE chatgpt_clone;

CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(50) NOT NULL,
  email         VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX idx_users_email (email)
);

CREATE TABLE IF NOT EXISTS sessions (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  UNIQUE INDEX idx_sessions_token (token_hash),
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

ALTER TABLE chats ADD COLUMN user_id INT NULL AFTER shared_message_id;
ALTER TABLE chats ADD INDEX idx_chats_user (user_id);
ALTER TABLE projects ADD COLUMN user_id INT NULL AFTER name;
ALTER TABLE projects ADD INDEX idx_projects_user (user_id);
