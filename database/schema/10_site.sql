-- The CMS: every page, the look, the form, the messages and the modules are documents
CREATE TABLE site_documents (
  doc_key VARCHAR(80) PRIMARY KEY COMMENT 'look, form, messages, modules, site or page:slug',
  draft JSON NULL COMMENT 'Empty means a deleted page waiting to be published',
  published JSON NULL COMMENT 'Empty means never published',
  revision INT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Stops one admin overwriting another',
  updated_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL, updated_at TIMESTAMP NULL,
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE site_versions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  doc_key VARCHAR(80) NOT NULL,
  content JSON NOT NULL,
  published_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL,
  INDEX (doc_key, id),
  FOREIGN KEY (published_by) REFERENCES users(id) ON DELETE SET NULL
);
