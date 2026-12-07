-- SEO 文章表 seo_articles（/guides 模块，2026-12-02）
-- 在测试库先跑，生产上线前再跑一次。本机无 PHP/MySQL，未实测。
-- 注意：若表已存在（例如已由 api/lib/db.php 的 ensure_seo_articles_table() 自动建过），
-- CREATE TABLE IF NOT EXISTS 与索引创建会直接跳过或报错，可忽略；不要因此中断。
-- MySQL 适用；SQLite 请用 ensure_seo_articles_table()（类型已做分支），不要直接跑本文件。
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
  faq_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  published_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE UNIQUE INDEX idx_seo_articles_slug ON seo_articles (slug);
CREATE INDEX idx_seo_articles_list ON seo_articles (site_id, status, published_at);
