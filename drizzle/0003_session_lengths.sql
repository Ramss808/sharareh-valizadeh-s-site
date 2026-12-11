ALTER TABLE slots ADD COLUMN length_minutes INTEGER NOT NULL DEFAULT 50 CHECK(length_minutes IN (45,50,60));
--> statement-breakpoint
CREATE TABLE bookings_new (
  slot_start INTEGER PRIMARY KEY REFERENCES slots(starts_at) ON DELETE RESTRICT,
  reference TEXT NOT NULL UNIQUE,
  modality TEXT NOT NULL CHECK(modality IN ('online','in-person','phone','couples-in-person')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK(duration_minutes IN (45,50,60))
);
--> statement-breakpoint
INSERT INTO bookings_new (slot_start,reference,modality,name,phone,duration_minutes)
SELECT slot_start,reference,modality,name,phone,50 FROM bookings;
--> statement-breakpoint
CREATE TABLE payments_new (
  id TEXT PRIMARY KEY,
  starts_at INTEGER NOT NULL,
  modality TEXT NOT NULL CHECK(modality IN ('online','in-person','phone','couples-in-person')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  amount_rial INTEGER NOT NULL CHECK(amount_rial > 0),
  mode TEXT NOT NULL CHECK(mode IN ('sandbox','live')),
  state TEXT NOT NULL CHECK(state IN ('creating','pending','failed','paid','review')),
  authority TEXT UNIQUE,
  gateway_ref TEXT,
  created_at INTEGER NOT NULL,
  hold_until INTEGER NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK(duration_minutes IN (45,50,60))
);
--> statement-breakpoint
INSERT INTO payments_new (id,starts_at,modality,name,phone,amount_rial,mode,state,authority,gateway_ref,created_at,hold_until,duration_minutes)
SELECT id,starts_at,modality,name,phone,amount_rial,mode,state,authority,gateway_ref,created_at,hold_until,50 FROM payments;
--> statement-breakpoint
CREATE TABLE booking_sms_new (
  booking_ref TEXT NOT NULL REFERENCES payments_new(id),
  recipient TEXT NOT NULL CHECK(recipient IN ('customer','manager')),
  state TEXT NOT NULL CHECK(state IN ('queued','sending','submitted','failed','uncertain')),
  provider_ref TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (booking_ref, recipient)
);
--> statement-breakpoint
INSERT INTO booking_sms_new (booking_ref,recipient,state,provider_ref,updated_at)
SELECT booking_ref,recipient,state,provider_ref,updated_at FROM booking_sms;
--> statement-breakpoint
DROP TABLE booking_sms;
--> statement-breakpoint
DROP TABLE bookings;
--> statement-breakpoint
DROP TABLE payments;
--> statement-breakpoint
ALTER TABLE bookings_new RENAME TO bookings;
--> statement-breakpoint
ALTER TABLE payments_new RENAME TO payments;
--> statement-breakpoint
ALTER TABLE booking_sms_new RENAME TO booking_sms;
--> statement-breakpoint
CREATE INDEX payment_holds ON payments (starts_at, hold_until) WHERE state IN ('creating','pending');
