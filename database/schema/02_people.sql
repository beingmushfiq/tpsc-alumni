-- People
CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone VARCHAR(20) NOT NULL UNIQUE COMMENT 'International format, +8801...',
  phone_verified_at TIMESTAMP NULL,
  username VARCHAR(60) NULL UNIQUE COMMENT 'Super admins only, for their own sign-in page',
  email VARCHAR(191) NULL UNIQUE,
  google_id VARCHAR(191) NULL UNIQUE,
  password VARCHAR(255) NULL,
  locale ENUM('bn','en') NOT NULL DEFAULT 'bn',
  status ENUM('active','suspended') NOT NULL DEFAULT 'active',
  remember_token VARCHAR(100) NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL, deleted_at TIMESTAMP NULL
);
CREATE TABLE phone_codes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone VARCHAR(20) NOT NULL,
  code_hash VARCHAR(255) NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  INDEX (phone, created_at)
);
CREATE TABLE batches (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam ENUM('SSC','HSC') NOT NULL,
  year SMALLINT UNSIGNED NOT NULL,
  UNIQUE (exam, year)
);
CREATE TABLE profiles (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  batch_id BIGINT UNSIGNED NOT NULL,
  name_bn VARCHAR(150) NULL, name_en VARCHAR(150) NULL,
  study_group ENUM('science','humanities','business','other') NULL,
  photo_path VARCHAR(255) NULL,
  profession VARCHAR(120) NULL, organization VARCHAR(150) NULL,
  city VARCHAR(100) NULL, country CHAR(2) NOT NULL DEFAULT 'BD',
  bio VARCHAR(1000) NULL,
  answers JSON NULL COMMENT 'Answers to the questions super admins add in the CMS, by question id',
  phone_visibility ENUM('request','batch','members') NOT NULL DEFAULT 'request',
  email_visibility ENUM('request','batch','members') NOT NULL DEFAULT 'request',
  approval ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  approved_by BIGINT UNSIGNED NULL, approved_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  CONSTRAINT profile_name CHECK (name_bn IS NOT NULL OR name_en IS NOT NULL),
  INDEX (batch_id, approval), INDEX (city), INDEX (profession),
  FULLTEXT (name_bn, name_en),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (batch_id) REFERENCES batches(id),
  FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE role_assignments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  role ENUM('super_admin','treasurer','event_manager','batch_representative','gate_volunteer') NOT NULL,
  batch_id BIGINT UNSIGNED NULL COMMENT 'Set only for a batch representative',
  scope_key BIGINT UNSIGNED AS (IFNULL(batch_id, 0)) STORED,
  granted_by BIGINT UNSIGNED NULL,
  alerted_at TIMESTAMP NULL COMMENT 'Last SMS about members waiting for approval',
  created_at TIMESTAMP NULL,
  UNIQUE (user_id, role, scope_key),
  CONSTRAINT rep_has_batch CHECK ((role = 'batch_representative') = (batch_id IS NOT NULL)),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (batch_id) REFERENCES batches(id),
  FOREIGN KEY (granted_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE contact_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  from_user_id BIGINT UNSIGNED NOT NULL, to_user_id BIGINT UNSIGNED NOT NULL,
  note VARCHAR(500) NULL,
  status ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  UNIQUE (from_user_id, to_user_id), INDEX (to_user_id, status),
  FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE representative_offers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL, batch_id BIGINT UNSIGNED NOT NULL,
  status ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  decided_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  UNIQUE (user_id, batch_id), INDEX (status),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (batch_id) REFERENCES batches(id),
  FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
);
