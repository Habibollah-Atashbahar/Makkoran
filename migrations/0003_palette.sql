-- New site palette: light sea blue, wave-foam white/grey, beach sand.
-- Only categories still using the original default colours are changed.
UPDATE categories SET color = CASE upper(color)
    WHEN '#0B6E8C' THEN '#2C7A96'
    WHEN '#C4552D' THEN '#7EC4DB'
    WHEN '#8A5A2B' THEN '#C9A86A'
    WHEN '#F2B33D' THEN '#E8D4A2'
    WHEN '#5B6770' THEN '#6E8790'
    ELSE color END,
  updated_at = now()
WHERE upper(color) IN ('#0B6E8C', '#C4552D', '#8A5A2B', '#F2B33D', '#5B6770');
ALTER TABLE categories ALTER COLUMN color SET DEFAULT '#2C7A96';
