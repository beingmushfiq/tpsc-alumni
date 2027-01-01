-- Jobs, mentoring and questions
CREATE TABLE job_posts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL, company VARCHAR(150) NOT NULL, city VARCHAR(100) NULL,
  field VARCHAR(100) NULL, type ENUM('full_time','part_time','internship','contract','remote') NOT NULL,
  description TEXT NOT NULL, how_to_apply VARCHAR(1000) NOT NULL, deadline DATE NOT NULL,
  status ENUM('open','closed','removed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (status, deadline), INDEX (field, city),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE saved_jobs (
  user_id BIGINT UNSIGNED NOT NULL, job_post_id BIGINT UNSIGNED NOT NULL, created_at TIMESTAMP NULL,
  PRIMARY KEY (user_id, job_post_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (job_post_id) REFERENCES job_posts(id) ON DELETE CASCADE
);
CREATE TABLE job_alerts (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  field VARCHAR(100) NULL COMMENT 'Empty means every field', city VARCHAR(100) NULL COMMENT 'Empty means everywhere',
  seen_at TIMESTAMP NOT NULL COMMENT 'Jobs posted after this are new to the member',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE mentor_offers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  topic VARCHAR(150) NOT NULL, details VARCHAR(1000) NULL, is_open BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (is_open), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE mentor_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  mentor_offer_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NOT NULL,
  note VARCHAR(1000) NOT NULL,
  status ENUM('pending','accepted','declined','finished') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  FOREIGN KEY (mentor_offer_id) REFERENCES mentor_offers(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE questions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL, title VARCHAR(250) NOT NULL, body TEXT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (is_hidden, created_at), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE answers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  question_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NULL, body TEXT NOT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
