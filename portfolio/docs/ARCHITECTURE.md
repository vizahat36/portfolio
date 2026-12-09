# Architecture and API

```mermaid
flowchart LR
  V["Public visitor"] --> N["Next.js and Vercel"]
  O["Portfolio owner"] --> N
  N --> A["Supabase Auth"]
  N --> D["PostgreSQL and RLS"]
  N --> S["Private Supabase Storage"]
  N --> G["GitHub API"]
```

| Component | Responsibility |
|---|---|
| Public pages | Render database-published content on request. Project and article pages resolve live slugs. Public media requests resolve references at request time. |
| Admin pages | Server verification uses Supabase Auth plus the registered owner UUID. Editing an existing entry uses its last database timestamp to detect concurrent changes. |
| PostgreSQL | One versioned content collection holds UUID-keyed draft and published payloads. Separate relational tables track owner, storage records, résumé versions, inbox, rate limits and audits. Partial unique indexes enforce live slugs, section IDs and active résumé. Mutations that affect linked content, files or résumé activation take a transaction lock. |
| Storage | Private bucket. Next.js authorizes access before streaming an object. Draft files and inactive résumés require an owner session. PDF responses are served with inline or attachment disposition. |
| GitHub | Reads a cached profile/repository/activity response in the public experience, with fallback when unavailable. Owner-triggered reads bypass that cache and import records only after review. |

The CMS uses Zod at the API boundary. PostgreSQL enforces privilege, reference validity on content mutations, live uniqueness, allowed kinds, publication consistency, MIME and size limits, and foreign keys for resume assets and the owner. The original brief requested a separate normalized table for every content category and child collection. This implementation groups variable content fields in validated JSONB payloads so draft and live edits share a publication mechanism. Media, contact, résumé, owner and audit records remain relational. The reference graph and the backup format depend on stable UUIDs.

| Method and path | Access and behavior |
|---|---|
| `GET /`, `GET /projects/:slug`, `GET /articles/:slug` | Published content and settings. Hidden sections suppress their detail pages. |
| `GET /robots.txt`, `GET /sitemap.xml` | Reflect indexing settings and published details. |
| `POST /api/contact` | Same origin. Accepts JSON `name`, `email`, `message` and optional honeypot `website`. Returns 201 only after database insert. |
| `GET /api/resume` | Active public PDF when enabled. Add `?download=1` for attachment. |
| `GET /api/media/:id` | Published reference required. Add `?private=1` for verified owner access and `download=1` for attachment. |
| `POST /api/auth` | Same-origin JSON. Actions `login`, `request`, `reset`, `logout`. Login verifies owner membership; password recovery uses the Supabase redirect. |
| `GET /auth/callback` | Uses the Supabase PKCE recovery code and redirects to the owner password form. |
| `POST /api/admin` | Same origin and verified owner. JSON operations `content`, `resume`, `media`, `inbox`, `github` and `restore`. File uploads use multipart `file` and optional `alt`, `resume` or `replace`. |

Service-role secrets remain in server-only execution. Database policies give authenticated users read permission only through owner-filtered RLS and restrict writes to explicit checks or server service access. Public read functions sanitize the profile phone and return only visible records. Password and contact rates use PostgreSQL counters and hashed requester data. Uploaded media uses a private bucket, generated object keys, size caps and basic file signature checks. Scripts, SVG uploads, and user-supplied raw HTML in Markdown are disabled. A backup restore changes content only and does not restore Supabase Auth or any private signing credentials.
