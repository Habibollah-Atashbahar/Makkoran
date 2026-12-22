-- ============================================================
--  Vercel edition: shared rate limiter, image placeholders, plan priority
-- ============================================================
CREATE TABLE rate_limits (
    key          VARCHAR(200) PRIMARY KEY,
    count        INTEGER NOT NULL DEFAULT 1,
    window_start TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX rate_limits_window_idx ON rate_limits(window_start);

ALTER TABLE photos ADD COLUMN blur TEXT NOT NULL DEFAULT '';
ALTER TABLE places ADD COLUMN featured_priority INTEGER NOT NULL DEFAULT 0;
ALTER TABLE otp_codes ADD COLUMN ip VARCHAR(64) NOT NULL DEFAULT '';

-- foreign keys used by joins / cascades
CREATE INDEX places_category_idx  ON places(category_id);
CREATE INDEX reviews_user_idx     ON reviews(user_id);
CREATE INDEX favorites_place_idx  ON favorites(place_id);
CREATE INDEX photos_uploader_idx  ON photos(uploader_id);
CREATE INDEX payments_place_idx   ON payments(place_id);
