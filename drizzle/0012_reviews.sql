CREATE TABLE session_reviews (
  id TEXT PRIMARY KEY,
  booking TEXT UNIQUE NOT NULL REFERENCES bookings(reference) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK(state IN ('queued','skipped','sending','submitted','failed','uncertain','answered')),
  due INTEGER NOT NULL,
  digest TEXT UNIQUE,
  expires INTEGER,
  rating INTEGER CHECK(rating BETWEEN 1 AND 5),
  comment TEXT,
  consent INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT 'pending' CHECK(visibility IN ('pending','public','hidden')),
  answered_at INTEGER
);
--> statement-breakpoint
CREATE INDEX review_schedule ON session_reviews(state,due);
