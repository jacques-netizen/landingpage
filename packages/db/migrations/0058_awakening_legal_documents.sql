-- Awakening copy (owner, 2026-12-28): the legal documents get a new version naming Awakening instead of
-- Maison d'Élites. Versions are only ever added, never changed. [Company name] and [state] are
-- placeholders until Awakening sends them; the governing law still says New Mexico and must be set by
-- their lawyer before launch.
INSERT INTO "legal_documents" ("slug", "version", "title", "body_markdown", "effective_at")
SELECT d.slug, d.version + 1, d.title,
  replace(replace(replace(replace(replace(replace(d.body_markdown,
    'Maison d''Élites LLC, a limited liability company formed in New Mexico, United States',
      '[Company name], a [state] company'),
    'Maison d''Élites LLC, a New Mexico limited liability company',
      '[Company name], a [state] company'),
    'Maison d''Élites LLC', '[Company name]'),
    'Maison d''Élites', 'Awakening'),
    'app.maisondelites.com', 'app.awakening.example'),
    'maisondelites.com', 'awakening.example'),
  now()
FROM "legal_documents" d
WHERE d.version = (SELECT max(x.version) FROM "legal_documents" x WHERE x.slug = d.slug)
  AND d.body_markdown LIKE '%Maison d''Élites%';
