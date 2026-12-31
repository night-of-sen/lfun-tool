-- Featured 直链 GitHub + 代理商批量投放字段（运行时 ensure_sponsor_tables() 也会自动幂等执行）
ALTER TABLE sponsorships ADD COLUMN direct_link TINYINT NOT NULL DEFAULT 0;
ALTER TABLE sponsorships ADD COLUMN agency_name VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN batch_code VARCHAR(40) NOT NULL DEFAULT '';
ALTER TABLE sponsorships ADD COLUMN batch_token CHAR(32) NOT NULL DEFAULT '';
CREATE INDEX idx_sponsorships_batch ON sponsorships (batch_token);
