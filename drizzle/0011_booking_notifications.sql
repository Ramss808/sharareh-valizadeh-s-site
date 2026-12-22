ALTER TABLE bookings ADD COLUMN reserved_at INTEGER;
--> statement-breakpoint
CREATE INDEX bookings_phone_recent ON bookings(phone,reserved_at);
--> statement-breakpoint
CREATE TABLE booking_notifications (
  booking_ref TEXT NOT NULL REFERENCES bookings(reference) ON DELETE CASCADE,
  recipient TEXT NOT NULL CHECK(recipient IN ('customer','manager','counselor')),
  state TEXT NOT NULL CHECK(state IN ('queued','sending','submitted','failed','uncertain')),
  provider_ref TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (booking_ref,recipient)
);
