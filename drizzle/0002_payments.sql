CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  starts_at INTEGER NOT NULL,
  modality TEXT NOT NULL CHECK(modality IN ('online','in-person')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  amount_rial INTEGER NOT NULL CHECK(amount_rial > 0),
  mode TEXT NOT NULL CHECK(mode IN ('sandbox','live')),
  state TEXT NOT NULL CHECK(state IN ('creating','pending','failed','paid','review')),
  authority TEXT UNIQUE,
  gateway_ref TEXT,
  created_at INTEGER NOT NULL,
  hold_until INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX payment_holds ON payments (starts_at, hold_until) WHERE state IN ('creating','pending');
--> statement-breakpoint
CREATE TABLE booking_sms (
  booking_ref TEXT NOT NULL REFERENCES payments(id),
  recipient TEXT NOT NULL CHECK(recipient IN ('customer','manager')),
  state TEXT NOT NULL CHECK(state IN ('queued','sending','submitted','failed','uncertain')),
  provider_ref TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (booking_ref, recipient)
);
