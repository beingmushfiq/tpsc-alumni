-- Blood bank
CREATE TABLE donor_profiles (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  blood_group ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NOT NULL,
  district VARCHAR(80) NOT NULL, area VARCHAR(100) NULL,
  last_donated_on DATE NULL, is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (blood_group, district, is_available),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE blood_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  blood_group ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NOT NULL,
  bags TINYINT UNSIGNED NOT NULL, hospital VARCHAR(200) NOT NULL,
  district VARCHAR(80) NOT NULL, area VARCHAR(100) NULL,
  contact_phone VARCHAR(20) NOT NULL, needed_by DATETIME NOT NULL, note VARCHAR(500) NULL,
  status ENUM('open','fulfilled','expired','cancelled') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (status, needed_by), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE blood_responses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  blood_request_id BIGINT UNSIGNED NOT NULL, donor_id BIGINT UNSIGNED NOT NULL,
  status ENUM('alerted','accepted','declined','donated') NOT NULL DEFAULT 'alerted',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  UNIQUE (blood_request_id, donor_id),
  FOREIGN KEY (blood_request_id) REFERENCES blood_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE
);
