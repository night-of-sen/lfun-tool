-- SEO 文章表（/guides）：MySQL 5.7/8.0 & MariaDB 兼容（TEXT 列不设静态 DEFAULT）
CREATE TABLE IF NOT EXISTS seo_articles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(120) NOT NULL,
  site_id VARCHAR(40) NOT NULL DEFAULT 'tools',
  status VARCHAR(16) NOT NULL DEFAULT 'draft',
  title VARCHAR(200) NOT NULL,
  meta_title VARCHAR(200) NOT NULL DEFAULT '',
  meta_description VARCHAR(300) NOT NULL DEFAULT '',
  focus_keyword VARCHAR(120) NOT NULL DEFAULT '',
  featured_image_url VARCHAR(500) NOT NULL DEFAULT '',
  featured_image_alt VARCHAR(200) NOT NULL DEFAULT '',
  featured_image_credit VARCHAR(200) NOT NULL DEFAULT '',
  content_html MEDIUMTEXT NOT NULL,
  faq_json TEXT NOT NULL,
  tags_json TEXT NOT NULL,
  published_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY idx_seo_articles_slug (slug),
  KEY idx_seo_articles_list (site_id, status, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
