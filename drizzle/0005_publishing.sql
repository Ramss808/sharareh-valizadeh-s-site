CREATE TABLE videos (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(provider IN ('upload','aparat','youtube')),
  source TEXT NOT NULL,
  published INTEGER NOT NULL CHECK(published IN (0,1)),
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE events (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  format TEXT NOT NULL CHECK(format IN ('in-person','online')),
  venue TEXT NOT NULL,
  free INTEGER NOT NULL CHECK(free IN (0,1)),
  registration_open INTEGER NOT NULL CHECK(registration_open IN (0,1)),
  published INTEGER NOT NULL CHECK(published IN (0,1)),
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE event_registrations (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  registered_at INTEGER NOT NULL,
  PRIMARY KEY (event_id,email),
  UNIQUE (event_id,phone)
);
