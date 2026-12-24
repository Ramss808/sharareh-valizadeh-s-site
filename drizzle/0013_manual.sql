ALTER TABLE bookings ADD COLUMN manual INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE bookings ADD COLUMN coordination TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE weekly_followups (
  booking TEXT PRIMARY KEY REFERENCES bookings(reference) ON DELETE CASCADE,
  due INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('queued','sending','submitted','failed','uncertain','cancelled','superseded')),
  updated INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX weekly_due ON weekly_followups(state,due);
