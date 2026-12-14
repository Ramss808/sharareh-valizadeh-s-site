ALTER TABLE articles ADD COLUMN service_id TEXT;
CREATE UNIQUE INDEX published_service_article ON articles(service_id)
  WHERE service_id IS NOT NULL AND published = 1;
