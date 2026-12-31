-- Events and tickets
CREATE TABLE events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  title_bn VARCHAR(200) NOT NULL, title_en VARCHAR(200) NOT NULL,
  about TEXT NULL, venue VARCHAR(200) NULL,
  club_id BIGINT UNSIGNED NULL, batch_id BIGINT UNSIGNED NULL,
  starts_at DATETIME NULL COMMENT 'Empty until the date is fixed', ends_at DATETIME NULL,
  registration_opens_at DATETIME NULL, registration_closes_at DATETIME NULL,
  refund_until DATE NULL COMMENT 'Last day a member can ask for the money back',
  seat_limit INT UNSIGNED NULL,
  status ENUM('draft','published','finished','cancelled') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (status, starts_at),
  FOREIGN KEY (club_id) REFERENCES clubs(id), FOREIGN KEY (batch_id) REFERENCES batches(id)
);
CREATE TABLE event_prices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id BIGINT UNSIGNED NOT NULL,
  attendee_type ENUM('alumnus','spouse','child','guest') NOT NULL,
  batch_year_from SMALLINT UNSIGNED NOT NULL DEFAULT 1947,
  batch_year_to SMALLINT UNSIGNED NOT NULL DEFAULT 9999,
  amount INT UNSIGNED NOT NULL,
  UNIQUE (event_id, attendee_type, batch_year_from),
  CONSTRAINT price_years CHECK (batch_year_to >= batch_year_from),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);
CREATE TABLE registrations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NOT NULL,
  reference CHAR(10) NOT NULL UNIQUE,
  status ENUM('draft','submitted','confirmed','cancelling','cancelled') NOT NULL DEFAULT 'draft',
  total_amount INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  UNIQUE (event_id, user_id), INDEX (event_id, status),
  FOREIGN KEY (event_id) REFERENCES events(id), FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE attendees (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  registration_id BIGINT UNSIGNED NOT NULL,
  type ENUM('alumnus','spouse','child','guest') NOT NULL,
  name VARCHAR(150) NOT NULL,
  tshirt_size VARCHAR(10) NULL, food_choice VARCHAR(50) NULL,
  price INT UNSIGNED NOT NULL COMMENT 'Price on the day of registration',
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  INDEX (registration_id),
  FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE
);
CREATE TABLE tickets (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attendee_id BIGINT UNSIGNED NOT NULL,
  code CHAR(26) NOT NULL UNIQUE COMMENT 'Random value inside the QR code',
  status ENUM('valid','void') NOT NULL DEFAULT 'valid',
  issued_at TIMESTAMP NULL, voided_at TIMESTAMP NULL,
  -- A lost or shared ticket is voided and replaced, so one person never holds two working codes.
  active_attendee BIGINT UNSIGNED AS (IF(status = 'valid', attendee_id, NULL)) VIRTUAL,
  UNIQUE one_valid_ticket_per_person (active_attendee),
  UNIQUE (id, attendee_id),
  FOREIGN KEY (attendee_id) REFERENCES attendees(id)
);
CREATE TABLE check_ins (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ticket_id BIGINT UNSIGNED NOT NULL UNIQUE COMMENT 'Each code scans once; the app refuses void tickets',
  attendee_id BIGINT UNSIGNED NOT NULL UNIQUE COMMENT 'One entry per person, even after a reissue',
  gate VARCHAR(50) NULL, scanned_by BIGINT UNSIGNED NULL,
  scanned_at DATETIME NOT NULL,
  scan_key CHAR(36) NULL UNIQUE COMMENT 'Same key means the same scan sent again after a lost reply, not a second entry',
  tshirt_given BOOLEAN NOT NULL DEFAULT FALSE, coupons_given BOOLEAN NOT NULL DEFAULT FALSE,
  FOREIGN KEY (ticket_id, attendee_id) REFERENCES tickets(id, attendee_id),
  FOREIGN KEY (scanned_by) REFERENCES users(id) ON DELETE SET NULL
);
