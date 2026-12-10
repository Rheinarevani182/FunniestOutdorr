BEGIN;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS overdue_disposition TEXT NOT NULL DEFAULT 'late' CHECK (overdue_disposition IN ('late','unreturned','lost'));
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS overdue_note TEXT NOT NULL DEFAULT '';
COMMIT;
