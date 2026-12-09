# Verification report

## Executed

| Check | Result |
|---|---|
| Dependency installation and locked versions | Passed |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `npm test`, seven migration and policy tests against PGlite/PostgreSQL | Passed |
| Cloud Browser public home and all three project detail pages | Passed |
| Cloud Browser theme toggle and public-preview résumé download | Passed |
| Cloud Browser logged-out redirect from `/admin` to `/admin/login` | Passed |

The PostgreSQL tests executed both supplied SQL migrations and exercised role permissions, separate draft and live revisions, stale-revision rejection, unpublishing, public phone visibility, headline and accent changes, section ordering, active résumé isolation, seed idempotence, validated restore rollback, inbox transitions, and rate limiting. PGlite tests use the database schema and policies with minimal stand-ins for hosted Auth and Storage internals.

## Production acceptance on a configured staging project

Use the future production host configuration or a staging project with its own owner and Supabase backend. A read-only preview cannot execute these tests. Real Supabase Auth and Storage were not provisioned during development.

| # | Test | Required result |
|---|---|---|
| 1 | Sign in as the registered owner on staging | Access to dashboard only for the owner |
| 2–5 | Create a project draft, open private preview, publish, edit, then unpublish | Public page appears only after publish. Draft edit leaves live version intact. Unpublish returns 404 for the detail page |
| 6–7 | Add experience and change the headline | Both changes appear after publish |
| 8–9 | Upload and activate a new résumé. Preview and download it | New file and filename through both public links. Inactive files return 404 anonymously |
| 10–12 | Add and delete a skill, change accent, reorder and hide a section | Public page and navigation reflect only published changes |
| 13–14 | Submit contact and inspect inbox | 201 from form submission and exactly one new inbox row |
| 15–16 | Request protected pages and APIs anonymously and with a non-owner Auth user | No access to admin, private media, drafts, inbox or mutations |
| 17–18 | Restart the application and reload public pages after editing | Content remains and publish needs no deployment |
| 19 | Test logout, expiry, and forgotten-password delivery | Session revokes on logout, expiry challenges or refreshes as configured. Recovery goes only to the owner |
| 20 | Export backup, change content, validate and restore | Transaction restores previous public and draft revisions |
| Additional | Tab through forms at desktop, tablet, mobile; try oversized or invalid uploads; submit contact and login repeatedly | Responsive layout, focus visibility, upload rejection, and HTTP 429 where appropriate |

Check accessible labels and contrast before shipping newly chosen accent colors. Review logs for auth, backup and upload errors. Inspect browser network responses to confirm authentication cookies stay HTTP-only and secure on HTTPS. Check SEO metadata, canonical domain, `robots.txt` and `sitemap.xml`, and preview and download the exact résumé intended for visitors.
