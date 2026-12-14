CREATE TABLE therapy_rooms (
  booking_ref TEXT PRIMARY KEY NOT NULL REFERENCES bookings(reference) ON DELETE CASCADE,
  meet_code TEXT NOT NULL UNIQUE,
  guest_token TEXT NOT NULL UNIQUE
);
