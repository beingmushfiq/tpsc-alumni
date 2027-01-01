-- News, gallery, souvenir and memorial
CREATE TABLE posts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type ENUM('news','notice','souvenir','literature','memorial') NOT NULL,
  club_id BIGINT UNSIGNED NULL, batch_id BIGINT UNSIGNED NULL, user_id BIGINT UNSIGNED NULL,
  byline VARCHAR(150) NULL COMMENT 'Writer without an account, set by a super admin',
  title VARCHAR(250) NOT NULL, body MEDIUMTEXT NULL, cover_path VARCHAR(255) NULL,
  status ENUM('draft','submitted','published','rejected') NOT NULL DEFAULT 'draft',
  reason VARCHAR(300) NULL COMMENT 'What the writer should change',
  reviewed_by BIGINT UNSIGNED NULL, published_at DATETIME NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (type, status, published_at),
  FOREIGN KEY (club_id) REFERENCES clubs(id), FOREIGN KEY (batch_id) REFERENCES batches(id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE albums (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  event_id BIGINT UNSIGNED NULL, batch_id BIGINT UNSIGNED NULL, club_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  FOREIGN KEY (event_id) REFERENCES events(id), FOREIGN KEY (batch_id) REFERENCES batches(id),
  FOREIGN KEY (club_id) REFERENCES clubs(id)
);
CREATE TABLE photos (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  album_id BIGINT UNSIGNED NULL, batch_id BIGINT UNSIGNED NULL, user_id BIGINT UNSIGNED NULL,
  path VARCHAR(255) NOT NULL, width SMALLINT UNSIGNED NOT NULL, height SMALLINT UNSIGNED NOT NULL,
  caption VARCHAR(300) NULL, taken_year SMALLINT UNSIGNED NULL,
  status ENUM('submitted','published','rejected') NOT NULL DEFAULT 'submitted',
  reason VARCHAR(300) NULL,
  reviewed_by BIGINT UNSIGNED NULL, published_at DATETIME NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (status, published_at), INDEX (batch_id, status),
  FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE SET NULL,
  FOREIGN KEY (batch_id) REFERENCES batches(id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);
