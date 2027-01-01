-- Clubs
CREATE TABLE clubs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name_bn VARCHAR(150) NOT NULL, name_en VARCHAR(150) NOT NULL,
  category ENUM('skill','language','literature','debate','science_tech','sports','arts','photography','volunteering','career','other') NOT NULL,
  about TEXT NULL, cover_path VARCHAR(255) NULL,
  join_rule ENUM('open','request') NOT NULL DEFAULT 'open',
  status ENUM('active','closed') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL
);
CREATE TABLE club_members (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  club_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NOT NULL,
  role ENUM('member','moderator','secretary','president') NOT NULL DEFAULT 'member',
  status ENUM('pending','active','left','removed') NOT NULL DEFAULT 'active',
  term_ends_on DATE NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  UNIQUE (club_id, user_id), INDEX (user_id, status),
  FOREIGN KEY (club_id) REFERENCES clubs(id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE club_courses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  club_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL, about TEXT NULL,
  trainer_user_id BIGINT UNSIGNED NULL, trainer_name VARCHAR(150) NULL,
  fee INT UNSIGNED NOT NULL DEFAULT 0, seat_limit INT UNSIGNED NULL,
  min_attendance_percent TINYINT UNSIGNED NOT NULL DEFAULT 80,
  status ENUM('draft','open','running','finished','cancelled') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  CONSTRAINT attendance_percent CHECK (min_attendance_percent <= 100),
  UNIQUE (id, club_id),
  FOREIGN KEY (club_id) REFERENCES clubs(id),
  FOREIGN KEY (trainer_user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE club_enrolments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  course_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NOT NULL,
  status ENUM('awaiting_payment','enrolled','completed','dropped') NOT NULL DEFAULT 'enrolled',
  certificate_code CHAR(26) NULL UNIQUE, certificate_issued_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  UNIQUE (course_id, user_id),
  FOREIGN KEY (course_id) REFERENCES club_courses(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE club_sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  club_id BIGINT UNSIGNED NOT NULL,
  course_id BIGINT UNSIGNED NULL COMMENT 'Empty for a single meeting',
  title VARCHAR(200) NOT NULL,
  starts_at DATETIME NOT NULL, ends_at DATETIME NOT NULL,
  place VARCHAR(200) NULL, online_url VARCHAR(500) NULL,
  status ENUM('planned','held','cancelled') NOT NULL DEFAULT 'planned',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  CONSTRAINT session_times CHECK (ends_at > starts_at),
  INDEX (club_id, starts_at),
  FOREIGN KEY (club_id) REFERENCES clubs(id),
  FOREIGN KEY (course_id, club_id) REFERENCES club_courses(id, club_id)
);
CREATE TABLE club_attendance (
  session_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NOT NULL,
  status ENUM('present','late','absent') NOT NULL,
  marked_by BIGINT UNSIGNED NULL, created_at TIMESTAMP NULL,
  PRIMARY KEY (session_id, user_id),
  FOREIGN KEY (session_id) REFERENCES club_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE club_materials (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  club_id BIGINT UNSIGNED NOT NULL, course_id BIGINT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL, file_path VARCHAR(255) NULL, url VARCHAR(500) NULL,
  added_by BIGINT UNSIGNED NULL, created_at TIMESTAMP NULL,
  CONSTRAINT material_source CHECK ((file_path IS NULL) <> (url IS NULL)),
  FOREIGN KEY (club_id) REFERENCES clubs(id),
  FOREIGN KEY (course_id, club_id) REFERENCES club_courses(id, club_id),
  FOREIGN KEY (added_by) REFERENCES users(id) ON DELETE SET NULL
);
