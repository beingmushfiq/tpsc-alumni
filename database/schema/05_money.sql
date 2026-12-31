-- Money
CREATE TABLE funds (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name_bn VARCHAR(150) NOT NULL, name_en VARCHAR(150) NOT NULL,
  type ENUM('general','scholarship','emergency') NOT NULL DEFAULT 'general',
  about TEXT NULL, target_amount INT UNSIGNED NULL,
  status ENUM('open','closed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL
);
CREATE TABLE donations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fund_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NULL,
  donor_name VARCHAR(150) NULL, amount INT UNSIGNED NOT NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMP NULL,
  CONSTRAINT donation_amount CHECK (amount > 0),
  FOREIGN KEY (fund_id) REFERENCES funds(id), FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE memberships (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  plan ENUM('annual','lifetime') NOT NULL, amount INT UNSIGNED NOT NULL,
  starts_on DATE NULL, ends_on DATE NULL,
  status ENUM('awaiting_payment','active','expired','cancelled') NOT NULL DEFAULT 'awaiting_payment',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (user_id, status), FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  registration_id BIGINT UNSIGNED NULL, donation_id BIGINT UNSIGNED NULL,
  membership_id BIGINT UNSIGNED NULL, enrolment_id BIGINT UNSIGNED NULL,
  method ENUM('bkash','nagad','cash','gateway') NOT NULL,
  transaction_id VARCHAR(64) NULL, sender_phone VARCHAR(20) NULL,
  amount INT UNSIGNED NOT NULL,
  status ENUM('submitted','confirmed','rejected','refunded') NOT NULL DEFAULT 'submitted',
  reason VARCHAR(500) NULL,
  reviewed_by BIGINT UNSIGNED NULL, reviewed_at TIMESTAMP NULL,
  refund_reference VARCHAR(64) NULL, refunded_by BIGINT UNSIGNED NULL, refunded_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  -- A rejected ID is freed, so a mistyped entry can be corrected and sent again.
  active_transaction VARCHAR(64) AS (IF(status = 'rejected', NULL, UPPER(transaction_id))) STORED,
  UNIQUE one_use_per_transaction (method, active_transaction),
  INDEX (status, created_at),
  CONSTRAINT one_purpose CHECK ((registration_id IS NOT NULL) + (donation_id IS NOT NULL) + (membership_id IS NOT NULL) + (enrolment_id IS NOT NULL) = 1),
  CONSTRAINT transaction_needed CHECK (method = 'cash' OR transaction_id IS NOT NULL),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (registration_id) REFERENCES registrations(id),
  FOREIGN KEY (donation_id) REFERENCES donations(id),
  FOREIGN KEY (membership_id) REFERENCES memberships(id),
  FOREIGN KEY (enrolment_id) REFERENCES club_enrolments(id),
  FOREIGN KEY (reviewed_by) REFERENCES users(id), FOREIGN KEY (refunded_by) REFERENCES users(id)
);
CREATE TABLE expenses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fund_id BIGINT UNSIGNED NULL, event_id BIGINT UNSIGNED NULL, club_id BIGINT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL, amount INT UNSIGNED NOT NULL, spent_on DATE NOT NULL,
  receipt_path VARCHAR(255) NULL, recorded_by BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  FOREIGN KEY (fund_id) REFERENCES funds(id), FOREIGN KEY (event_id) REFERENCES events(id),
  FOREIGN KEY (club_id) REFERENCES clubs(id), FOREIGN KEY (recorded_by) REFERENCES users(id)
);
CREATE TABLE aid_applications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fund_id BIGINT UNSIGNED NOT NULL, submitted_by BIGINT UNSIGNED NOT NULL,
  applicant_name VARCHAR(150) NOT NULL, details TEXT NOT NULL COMMENT 'Encrypted by the application',
  amount_requested INT UNSIGNED NULL, amount_approved INT UNSIGNED NULL,
  status ENUM('submitted','reviewing','approved','declined','paid') NOT NULL DEFAULT 'submitted',
  reviewed_by BIGINT UNSIGNED NULL, created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  FOREIGN KEY (fund_id) REFERENCES funds(id), FOREIGN KEY (submitted_by) REFERENCES users(id),
  FOREIGN KEY (reviewed_by) REFERENCES users(id)
);
