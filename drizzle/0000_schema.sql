CREATE TABLE slots (
  starts_at INTEGER PRIMARY KEY
);
--> statement-breakpoint
CREATE TABLE bookings (
  slot_start INTEGER PRIMARY KEY REFERENCES slots(starts_at) ON DELETE RESTRICT,
  reference TEXT NOT NULL UNIQUE,
  modality TEXT NOT NULL CHECK(modality IN ('online','in-person')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),
  updated_at INTEGER NOT NULL
);
