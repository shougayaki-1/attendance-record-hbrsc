DROP TABLE IF EXISTS audit_logs;
CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  user_id TEXT,
  team_id TEXT,
  action TEXT NOT NULL,
  details TEXT,
  ip_address TEXT,
  status TEXT,
  environment TEXT
);
-- 検索用のインデックス
CREATE INDEX idx_user_id ON audit_logs(user_id);
CREATE INDEX idx_action ON audit_logs(action);