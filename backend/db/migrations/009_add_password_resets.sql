-- Migration 009: "Forgot password?" links
-- The backend applies this by itself when it starts (db/setupSchema.js), so
-- running it by hand is only needed without that, with:
--   mysql -u root -p < backend/db/migrations/009_add_password_resets.sql

USE chatgpt_clone;

CREATE TABLE IF NOT EXISTS password_resets (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  UNIQUE INDEX idx_password_resets_token (token_hash),
  CONSTRAINT fk_password_resets_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
