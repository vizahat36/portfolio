# Mohammed Vijahath’s Developer Portfolio

A full-stack portfolio for backend and software engineering roles. It showcases selected projects, internship experience at STAN and Meeraq, open-source contributions, technical skills, and achievements. The same Next.js app serves the public site and the private content management dashboard.

[Live portfolio](https://vijahath-portfolio.onrender.com/) · [Admin sign-in](https://vijahath-portfolio.onrender.com/admin/login) · [LinkedIn](https://www.linkedin.com/in/mohammed-vijahath/)

## Screenshots

### Homepage

![Live portfolio homepage showing Mohammed Vijahath’s profile and navigation](portfolio/docs/portfolio-home.jpg)

### Selected projects

![Live portfolio project cards for FocusLearn, Employee Onboarding Tracker, AI Support Agent, Chat Room, and Ragna](portfolio/docs/portfolio-projects.jpg)

### Admin sign-in

![Portfolio administration sign-in screen with empty email and password fields](portfolio/docs/admin-sign-in.jpg)

## What the site does

- Browse case studies, work experience, skills, education, achievements, and open-source work.
- Download the active PDF résumé and reach out through the contact form.
- Read public GitHub activity when available. Curated repositories remain visible when the GitHub API is unavailable.

## What the admin panel does

| Area | What you can manage |
| --- | --- |
| Content | Edit the profile, projects, experience, skills, education, achievements, open-source contributions, articles, and social links. Save drafts, preview changes, and publish when ready. |
| Appearance and SEO | Update navigation, sections, theme, footer, and search and social metadata. |
| Résumés and media | Upload PDF versions, select the active résumé, and manage files referenced by published content. |
| Contact inbox | Read, archive, export, and reply to messages. Submissions are stored in Supabase. Automatic email notifications are not configured. |
| Backups and activity | Export or restore content JSON and review audited changes. Database and Storage backups are separate. |

Sign in with a confirmed Supabase Auth account registered as a portfolio administrator. Published edits are picked up by the site without a code deploy. See the [admin guide](portfolio/docs/ADMIN.md) for the publishing and backup workflows.

## Stack and repository layout

| Layer | Technology |
| --- | --- |
| UI | Next.js App Router, React, TypeScript, and Tailwind CSS |
| Backend | Next.js route handlers and server components |
| Data, auth, and files | Supabase PostgreSQL, Auth, and private Storage |
| Hosting | One Render Node Web Service for the frontend and backend |

The application lives in [`portfolio/`](portfolio/). Routes are in [`app/`](portfolio/app/), shared code in [`lib/`](portfolio/lib/), and database setup in [`supabase/`](portfolio/supabase/). See the [architecture and API guide](portfolio/docs/ARCHITECTURE.md) and [testing checklist](portfolio/docs/TESTING.md).

## Run the project locally

1. Install Node.js 22 or newer, then clone the repo and install dependencies.

   ```bash
   git clone https://github.com/vizahat36/portfolio.git
   cd portfolio/portfolio
   npm ci
   ```

2. Create a dedicated Supabase project. Run [the setup check](portfolio/supabase/setup/check.sql) in SQL Editor. For a fresh database, run [the combined install script](portfolio/supabase/setup/install-fresh.sql) once. If you track migrations with the Supabase CLI, use the [individual migration files](portfolio/supabase/migrations/) instead.
3. Disable public sign-ups in Supabase Auth, create a confirmed administrator under **Authentication → Users**, and copy that user's UUID. For local development, set the Auth Site URL to `http://localhost:3000` and allow `http://localhost:3000/auth/callback`.
4. Copy [`.env.example`](portfolio/.env.example) to `.env.local`. Fill in the project URL, publishable key, and server-only secret key. Generate a unique value for `CONTACT_HASH_SECRET` using `openssl rand -hex 32`. Keep local and server credentials out of Git.
5. Register the administrator and load the starter content, then start the app. Replace `YOUR_AUTH_USER_UUID` with the UUID from step 3.

   ```bash
   npm run setup:supabase -- --owner YOUR_AUTH_USER_UUID
   npm run dev
   ```

6. Open [the local site](http://localhost:3000/) and [admin sign-in](http://localhost:3000/admin/login).

For a public-only preview, leave Supabase settings empty and set `PORTFOLIO_PREVIEW=1` locally. This uses the starter snapshot and disables contact submissions and the admin dashboard.

## Deploy or resume on Render

Create a [Render Node Web Service](https://render.com/docs/deploy-nextjs-app) using this GitHub repository and the `main` branch. Leave the Root Directory blank if you use the following commands.

| Render setting | Value |
| --- | --- |
| Build command | `cd portfolio && npm ci --include=dev && npm run build` |
| Start command | `cd portfolio && npm start -- --hostname 0.0.0.0` |
| Environment | Add the Supabase URL, publishable key, server-only secret, and a unique `CONTACT_HASH_SECRET`. Set `SITE_URL` to the assigned HTTPS origin. |
| Supabase Auth URLs | Set the Site URL to the same origin and allow its exact `/auth/callback` URL. |

For a new Supabase database, complete the local setup above with that project's credentials before launching. If your Render service uses manual deploys, select **Manual Deploy → Deploy latest commit** after changing app code. To make content changes anytime, use the admin dashboard and publish your edits there.

If this project helped you, you can star it using the **Star** button at the top of the GitHub repository.
