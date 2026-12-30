-- AI Radar Hub — D1 SQLite Schema (Mode 2 Cloudflare Workers)
-- Normalized tables + filter/sort indexes + FTS5 full-text search & sync triggers

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS models (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  model_name TEXT NOT NULL,
  model_id TEXT NOT NULL,
  context_tokens INTEGER NOT NULL DEFAULT 0,
  quota_summary TEXT NOT NULL,
  rpm REAL,
  rpd REAL,
  tpm REAL,
  tools INTEGER NOT NULL DEFAULT 0,
  vision INTEGER NOT NULL DEFAULT 0,
  reasoning INTEGER NOT NULL DEFAULT 0,
  openai_compat INTEGER NOT NULL DEFAULT 0,
  use_cases_json TEXT NOT NULL DEFAULT '[]',
  caveat TEXT,
  verification_tier TEXT NOT NULL,
  source_url TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  evidence_excerpt TEXT NOT NULL,
  data_policy TEXT NOT NULL,
  card_requirement TEXT NOT NULL,
  eea_status TEXT NOT NULL,
  expires_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_models_provider ON models (provider);
CREATE INDEX IF NOT EXISTS idx_models_card_req ON models (card_requirement);
CREATE INDEX IF NOT EXISTS idx_models_data_policy ON models (data_policy);
CREATE INDEX IF NOT EXISTS idx_models_eea ON models (eea_status);
CREATE INDEX IF NOT EXISTS idx_models_context ON models (context_tokens DESC);
CREATE INDEX IF NOT EXISTS idx_models_checked_at ON models (checked_at DESC);

CREATE TABLE IF NOT EXISTS providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  models_count INTEGER NOT NULL DEFAULT 0,
  free_models_count INTEGER NOT NULL DEFAULT 0,
  max_context_tokens INTEGER NOT NULL DEFAULT 0,
  openai_compat INTEGER NOT NULL DEFAULT 0,
  supports_tools INTEGER NOT NULL DEFAULT 0,
  supports_vision INTEGER NOT NULL DEFAULT 0,
  verification_tier TEXT NOT NULL,
  source_url TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  evidence_excerpt TEXT NOT NULL,
  data_policy TEXT NOT NULL,
  card_requirement TEXT NOT NULL,
  eea_status TEXT NOT NULL,
  expires_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_providers_name ON providers (name);
CREATE INDEX IF NOT EXISTS idx_providers_free_count ON providers (free_models_count DESC);

CREATE TABLE IF NOT EXISTS news (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary_fr TEXT NOT NULL,
  source_name TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  cluster_size INTEGER NOT NULL DEFAULT 1,
  published_at TEXT NOT NULL,
  canonical_hash TEXT,
  verification_tier TEXT NOT NULL,
  source_url TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  evidence_excerpt TEXT NOT NULL,
  data_policy TEXT NOT NULL,
  card_requirement TEXT NOT NULL,
  eea_status TEXT NOT NULL,
  expires_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_news_published ON news (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_source ON news (source_name);
CREATE INDEX IF NOT EXISTS idx_news_hash ON news (canonical_hash);

CREATE TABLE IF NOT EXISTS changelog (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  detail TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  verification_tier TEXT NOT NULL,
  source_url TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  evidence_excerpt TEXT NOT NULL,
  data_policy TEXT NOT NULL,
  card_requirement TEXT NOT NULL,
  eea_status TEXT NOT NULL,
  expires_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_changelog_occurred ON changelog (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_changelog_kind ON changelog (kind);
CREATE INDEX IF NOT EXISTS idx_changelog_provider ON changelog (provider);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  severity TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  message TEXT NOT NULL,
  detected_at TEXT NOT NULL,
  verification_tier TEXT NOT NULL,
  source_url TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  evidence_excerpt TEXT NOT NULL,
  data_policy TEXT NOT NULL,
  card_requirement TEXT NOT NULL,
  eea_status TEXT NOT NULL,
  expires_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_alerts_detected ON alerts (detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts (severity);

CREATE TABLE IF NOT EXISTS source_health (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL,
  last_http_status INTEGER,
  avg_latency_ms INTEGER,
  items_count INTEGER,
  checked_at TEXT,
  note TEXT NOT NULL,
  url TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_source_health_status ON source_health (status);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- FTS5 full-text search indexes + sync triggers

CREATE VIRTUAL TABLE IF NOT EXISTS models_fts USING fts5(
  id UNINDEXED,
  provider,
  model_name,
  model_id,
  quota_summary,
  content='models',
  content_rowid='rowid'
);

CREATE TRIGGER IF NOT EXISTS trg_models_ai AFTER INSERT ON models BEGIN
  INSERT INTO models_fts(rowid, id, provider, model_name, model_id, quota_summary)
  VALUES (new.rowid, new.id, new.provider, new.model_name, new.model_id, new.quota_summary);
END;

CREATE TRIGGER IF NOT EXISTS trg_models_ad AFTER DELETE ON models BEGIN
  INSERT INTO models_fts(models_fts, rowid, id, provider, model_name, model_id, quota_summary)
  VALUES ('delete', old.rowid, old.id, old.provider, old.model_name, old.model_id, old.quota_summary);
END;

CREATE TRIGGER IF NOT EXISTS trg_models_au AFTER UPDATE ON models BEGIN
  INSERT INTO models_fts(models_fts, rowid, id, provider, model_name, model_id, quota_summary)
  VALUES ('delete', old.rowid, old.id, old.provider, old.model_name, old.model_id, old.quota_summary);
  INSERT INTO models_fts(rowid, id, provider, model_name, model_id, quota_summary)
  VALUES (new.rowid, new.id, new.provider, new.model_name, new.model_id, new.quota_summary);
END;

CREATE VIRTUAL TABLE IF NOT EXISTS news_fts USING fts5(
  id UNINDEXED,
  title,
  summary_fr,
  source_name,
  tags_json,
  content='news',
  content_rowid='rowid'
);

CREATE TRIGGER IF NOT EXISTS trg_news_ai AFTER INSERT ON news BEGIN
  INSERT INTO news_fts(rowid, id, title, summary_fr, source_name, tags_json)
  VALUES (new.rowid, new.id, new.title, new.summary_fr, new.source_name, new.tags_json);
END;

CREATE TRIGGER IF NOT EXISTS trg_news_ad AFTER DELETE ON news BEGIN
  INSERT INTO news_fts(news_fts, rowid, id, title, summary_fr, source_name, tags_json)
  VALUES ('delete', old.rowid, old.id, old.title, old.summary_fr, old.source_name, old.tags_json);
END;

CREATE TRIGGER IF NOT EXISTS trg_news_au AFTER UPDATE ON news BEGIN
  INSERT INTO news_fts(news_fts, rowid, id, title, summary_fr, source_name, tags_json)
  VALUES ('delete', old.rowid, old.id, old.title, old.summary_fr, old.source_name, old.tags_json);
  INSERT INTO news_fts(rowid, id, title, summary_fr, source_name, tags_json)
  VALUES (new.rowid, new.id, new.title, new.summary_fr, new.source_name, new.tags_json);
END;
