-- Owner request 2026-12-18: the owner's account signs in with the company address instead of the
-- personal one. Same account, same roles and history; only the address changes. Skipped if an
-- account already uses the company address.
UPDATE "users" SET "email" = 'jacques@maisondelitesagency.com', "updated_at" = now()
WHERE lower("email") = 'jacquesamoako@hotmail.be'
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE lower("email") = 'jacques@maisondelitesagency.com');
--> statement-breakpoint
INSERT INTO "audit_log" ("actor_id", "action", "entity", "entity_id", "before", "after")
SELECT NULL, 'user.email_change', 'user', "id"::text, '{"email":"jacquesamoako@hotmail.be"}'::jsonb,
  '{"email":"jacques@maisondelitesagency.com","via":"owner request 2026-12-18"}'::jsonb
FROM "users" WHERE lower("email") = 'jacques@maisondelitesagency.com'
  AND NOT EXISTS (SELECT 1 FROM "audit_log" WHERE "action" = 'user.email_change' AND "after"->>'via' = 'owner request 2026-12-18');
