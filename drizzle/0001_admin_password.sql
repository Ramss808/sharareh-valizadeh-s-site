CREATE TABLE admin_password (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  salt TEXT NOT NULL,
  digest TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE admin_sessions (
  token_digest TEXT PRIMARY KEY,
  identity TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE admin_login_limits (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  attempts INTEGER NOT NULL,
  until_at INTEGER NOT NULL
);
