# Mohammed Vijahath — Portfolio and CMS

A Next.js App Router application with a public portfolio, a private administrator dashboard, and Supabase for PostgreSQL, Auth and Storage. The dashboard can publish profile, project, experience, skill, résumé, article, appearance and section changes without a Git commit or a deployment. Public requests read the current published rows. Saving a draft preserves the existing published version.

## Guided Supabase setup

Use Node.js 22 or later. Run these commands from the folder with `package.json`:

```sh
npm ci
npm run setup:supabase
```

On the first run, the command creates `.env.local` and generates `CONTACT_HASH_SECRET`. Fill the three Supabase values it lists in that file. Keep the text you entered in `.env.local` and leave `SITE_URL` set to `http://localhost:3000` for local development.

1. In your Supabase Free project's SQL Editor, run `supabase/setup/check.sql` to check which portfolio objects exist. For a fresh project, run `supabase/setup/install-fresh.sql` once. It applies both migrations in a single transaction and displays the final checks. If you use the Supabase CLI to manage migration history, use the original migration files instead of the combined SQL file. If the base schema is already complete and the seed table and function are missing, run only the second migration. If you see a partial or inconsistent schema, review the failed migration before proceeding.
2. In Supabase Auth settings, disable public sign-ups. Create and confirm your administrator under **Authentication → Users**, then copy the user's UUID.
3. Open `.env.local` and add the Project URL, publishable key, and server secret key from your Supabase project. Keep the keys out of Git.
4. Use the confirmed Auth user's UUID in the setup command:

   ```sh
   npm run setup:supabase -- --owner YOUR-AUTH-USER-UUID
   npm run dev
   ```

The setup command checks the migrations and private résumé bucket, registers the administrator if there is no current owner, seeds your portfolio, and verifies the published-content endpoint. It preserves an existing owner and previously seeded content. Once the owner exists, you can rerun the command without the UUID. Open `http://localhost:3000/admin/login` and sign in with the account you created in Supabase.

## Run the full application

Use Node.js 22 or later and npm. Create a Supabase project and apply the migration files in `supabase/migrations/` in numeric order. You can use the Supabase CLI with a linked project and `supabase db push`, or run each complete SQL file through the Supabase SQL Editor. Use a new database or a dedicated staging project first.

1. In **Authentication → Sign In / Providers**, disable new user signups. In **Authentication → Users**, manually create the single owner with a confirmed address and a strong password. Supabase generates the user UUID. Register that exact UUID from the SQL Editor:

   ```sql
   insert into public.portfolio_owner(user_id)
   values ('<owner-user-uuid>');
   ```

   The singleton constraint allows only one owner. Invite or create the account through the dashboard before running this SQL. An authenticated account without the registered UUID gets no CMS privileges.

2. Run `npm ci` and copy `.env.example` to `.env.local`. Use the project's URL, publishable key and server secret from Supabase. A legacy service-role key can be supplied as the server secret where applicable. Generate the rate-limiting HMAC key with `openssl rand -hex 32`. Keep secrets out of Git and keep `PORTFOLIO_PREVIEW` unset.
3. Set the Supabase Auth **Site URL** for the environment and allow the exact `<site-origin>/auth/callback` redirect. Add `http://localhost:3000/auth/callback` for local testing only. Configure and test Auth SMTP and the password recovery template before relying on password reset. The app uses the default recovery link flow that returns a PKCE code to the callback.
4. The migrations create the **private** `portfolio-private` bucket. Keep it private. Object access flows only through the Next.js server. The app and the bucket cap individual files at 4,000,000 bytes to stay under Vercel's function request limit including multipart overhead.
5. Set `SITE_URL=http://localhost:3000` for local use. Run `npm run seed`, then `npm run dev`. Open `http://localhost:3000/` and sign in at `/admin/login`. The seed adds verified portfolio content and a résumé with the phone number removed. It records completion in the database. Rerunning it preserves edits and deletions.
6. To see only the public portfolio without a Supabase project, run `PORTFOLIO_PREVIEW=1 npm run dev` with Supabase keys unset. This mode reads a static seed snapshot and has no active contact form or CMS. It is disabled in Vercel production.

## Environment

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project publishable key |
| `SUPABASE_SECRET_KEY` | Server-only secret or legacy service-role key |
| `SITE_URL` | Exact externally reachable HTTPS origin on Vercel, with no path or trailing slash |
| `CONTACT_HASH_SECRET` | Random server-only string with at least 32 characters |
| `GITHUB_TOKEN` | Optional server-only read token for GitHub API capacity |
| `PORTFOLIO_PREVIEW` | Optional local-only public preview flag |

## Deploy to Vercel

1. Push the directory to a GitHub repository you control. Keep `.env.local` and your original résumé out of Git. The source includes the redacted résumé intended for public release. Keep the repository private during setup.
2. In Vercel, **Add New → Project**, import that repository, select Next.js, choose Node.js 22 or newer, and add the variables above. Give staging and production separate Supabase projects where possible. Leave public signups disabled in both.
3. Set the production `SITE_URL` to the exact Vercel deployment URL you intend visitors and the admin to use. Update Supabase's allowed recovery redirect and Site URL. Redeploy after environment changes. Content changes after setup require no redeploy.
4. For a custom domain, add the domain in the Vercel project's **Settings → Domains** and apply its DNS instructions. Switch `SITE_URL` and the Supabase Auth URLs to the verified HTTPS domain, and publish the matching canonical URL in **Admin → SEO**. Use one canonical host for sign-in and forms.
5. Before sharing the URL, sign in as the owner and run the production acceptance checklist in [Testing](docs/TESTING.md). Disable search indexing in CMS settings during setup if the domain is already reachable. Test password reset and ensure the active résumé contains only information intended for recruiters.

Supabase's advertised Free plan includes 500 MB of database space and 1 GB of file storage. Inactive projects may pause. Vercel Hobby eligibility and usage limits and Supabase billing limits can change. Check plan terms before deployment. SMTP, a custom domain, higher limits, or managed backups may cost extra. This application does not require purchases for local development.

- [Supabase Auth with Next.js](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Supabase plan limits](https://supabase.com/pricing)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)
- [Vercel custom domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain)

## Project guide

- [Admin user guide](docs/ADMIN.md)
- [Architecture and API](docs/ARCHITECTURE.md)
- [Testing and release checklist](docs/TESTING.md)
- [Content provenance and implementation limits](docs/CONTENT.md)
