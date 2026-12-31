-- Control
CREATE TABLE content_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  subject_type VARCHAR(50) NOT NULL, subject_id BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(500) NOT NULL, status ENUM('open','resolved','dismissed') NOT NULL DEFAULT 'open',
  handled_by BIGINT UNSIGNED NULL, created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  UNIQUE (user_id, subject_type, subject_id), INDEX (status),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE notifications (
  id CHAR(36) PRIMARY KEY,
  type VARCHAR(191) NOT NULL, notifiable_type VARCHAR(191) NOT NULL, notifiable_id BIGINT UNSIGNED NOT NULL,
  data JSON NOT NULL, read_at TIMESTAMP NULL, created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (notifiable_type, notifiable_id, read_at)
);
CREATE TABLE activity_log (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL, action VARCHAR(100) NOT NULL,
  subject_type VARCHAR(50) NULL, subject_id BIGINT UNSIGNED NULL,
  changes JSON NULL, ip_address VARCHAR(45) NULL, created_at TIMESTAMP NULL,
  INDEX (subject_type, subject_id), INDEX (user_id, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
