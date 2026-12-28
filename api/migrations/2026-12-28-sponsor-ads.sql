-- 赞助广告系统升级迁移（MySQL 5.7/8.0 & MariaDB 兼容；运行时 ensure_sponsor_tables() 也会自动幂等执行）
ALTER TABLE sponsorships MODIFY COLUMN slot VARCHAR(24) NOT NULL DEFAULT 'homepage';
ALTER TABLE sponsorships ADD COLUMN ad_type VARCHAR(16) NOT NULL DEFAULT 'tool';
ALTER TABLE sponsorships ADD COLUMN category VARCHAR(40) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN brand_name VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN title_zh VARCHAR(200) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN title_en VARCHAR(200) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN desc_zh VARCHAR(400) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN desc_en VARCHAR(400) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN cta_zh VARCHAR(60) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN cta_en VARCHAR(60) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN badge_zh VARCHAR(40) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN badge_en VARCHAR(40) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN image_url VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN target_url VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN report_token CHAR(32) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN amount_cny INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS sponsor_events (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sponsor_id INT UNSIGNED NOT NULL,
  event_type VARCHAR(16) NOT NULL,
  slot VARCHAR(24) NOT NULL DEFAULT '',
  lang VARCHAR(8) NOT NULL DEFAULT '',
  page_path VARCHAR(255) NOT NULL DEFAULT '',
  visitor_hash CHAR(32) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sp_events_main (sponsor_id, event_type, created_at),
  KEY idx_sp_events_dedup (sponsor_id, event_type, visitor_hash, created_at),
  KEY idx_sp_events_day (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
