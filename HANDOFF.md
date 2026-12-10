# Hostinger migration — handover

Written 2026-12-10 for whoever continues this work (Claude Code or a person).
Branch: `hostinger-mysql`. `main` is untouched and is what the live site runs.

## Goal

Move imadi-technologies.com (public site + Express API + admin panel) from
GitHub Pages + Render to the owner's **Hostinger "Unlimited" plan** (same limits
as Hostinger Business: Node.js web apps supported, MySQL/MariaDB only, no
PostgreSQL), using **Hostinger MySQL** instead of Neon PostgreSQL. No VPS, no
new paid services.

## Safety rules (from the owner — mandatory)

- Do not delete or modify `main` on GitHub, the Render service, or Neon.
- Do not cancel Render. Retire it only after the owner explicitly approves.
- Do not change DNS. When the time comes, change only the website records for
  `@` and `www`, and only with explicit approval. **Never touch MX, SPF, DKIM,
  DMARC or any other email record.**
- Never expose secrets: no passwords or connection strings in chat, commits,
  logs or screenshots. The owner types passwords into hPanel/Render himself.
- Never overwrite a production database. `import-data.mjs` refuses to run into a
  non-empty database; keep it that way.
- Test on a temporary Hostinger address first. Nothing incomplete goes live.
- Ask before anything irreversible.

## Current architecture (audited from the code)

- Public site: static HTML/CSS/JS in `public/` (no framework, no build step),
  currently deployed to **GitHub Pages** by `.github/workflows/deploy-pages.yml`
  (CNAME `imadi-technologies.com`).
- Backend: Node 22 + TypeScript + Express 5 + Prisma 6 (`src/app.ts`,
  `src/server.ts`), on **Render** at `imadi-platform-api.onrender.com`
  (Dockerfile). It also serves the admin panel at `/admin`.
- Database: **Neon PostgreSQL**. Render's `DATABASE_URL` points to the live
  database. The `DATABASE_URL` in this folder's `.env` points to an **older,
  different** Neon database (only 4 of 8 migrations, 2 case studies, 5 posts) —
  do not treat it as production.
- No background jobs or cron. Uploads were written to `public/uploads` on Render
  (lost on every Render deploy); no published content uses uploaded images.
- Email: SMTP via nodemailer (`SMTP_*` env vars).

## What is done on this branch (not yet committed)

1. `prisma/schema.prisma`
   - `provider = "mysql"`, `directUrl` removed.
   - `binaryTargets` adds `rhel-openssl-1.1.x`, `rhel-openssl-3.0.x`,
     `debian-openssl-3.0.x` (Hostinger runs RHEL-family Linux).
   - All `String[]` lists → `Json` (MySQL has no arrays). The app always writes
     these as arrays; reads return arrays.
   - Long text → `@db.Text` / `@db.LongText` (blog `content`); other strings
     widened to `@db.VarChar(512)`, unique ones to `@db.VarChar(255)`, because
     MySQL's default is VARCHAR(191) and the app accepts up to 500 characters.
2. `src/app.ts`
   - Removed Prisma `mode: 'insensitive'` (PostgreSQL-only, 5 places). MySQL's
     default collation already makes `contains` case-insensitive.
   - New `MEDIA_UPLOAD_DIR` env var: uploads are stored there and served at
     `/uploads`. Hostinger replaces the app folder on every deploy, so set it
     to a folder outside the app (e.g. in the home directory).
3. `public/config.json`: `apiBaseUrl` is now `""` → the site calls the API on
   its own address (site and API are served by the same Express app).
   `public/api.js` falls back to `location.origin` when it is empty.
4. All 40 `og:image` / `twitter:image` links changed from the Render host to
   `https://imadi-technologies.com/assets/...` (they would break when Render is
   retired).
5. `package.json`: `typescript` moved to `dependencies` (so a production
   install still builds); new script
   `build:hostinger = prisma generate && prisma migrate deploy && tsc`.
   `package-lock.json` re-synced (the old lock made `npm ci` fail).
6. `.gitignore`: `_backup/`.
7. `scripts/data/export-data.mjs` — read-only backup of every table as it
   really exists (raw SQL, includes `_prisma_migrations`) to `_backup/`.
   `scripts/data/import-data.mjs` — copies a backup into an EMPTY database, then
   verifies every record field by field (`--verify-only` to just verify).
   It skips Prisma's `_prisma_migrations` table. Table and column names in
   the raw backup match the Prisma models (Prisma's default naming), so no
   mapping is needed; check this once against the live backup before use.

`npx tsc --noEmit` passes with the MySQL schema.

## Remaining steps

1. **Back up the live database.** Copy `DATABASE_URL` from Render → service
   `imadi-platform-api` → Environment into `_backup/render.env` as
   `DATABASE_URL="..."` (never commit it), then, with a **PostgreSQL** Prisma
   client generated (`git stash`/switch to `main` and `npx prisma generate`):
   `DOTENV_CONFIG_PATH=_backup/render.env node scripts/data/export-data.mjs`
   Expect 8 applied migrations and counts matching the live API
   (≥4 published case studies, ≥10 blog posts).
   **Done 2026-12-10:** `_backup/imadi-db-backup-2026-12-10T11-22-43-843Z.json`
   (live Neon, 8 migrations): AdminUser 1, AuditLog 82, BlogPost 13,
   CaseStudy 4 (live API shows 4), ContactInquiry 0, NewsletterSubscriber 2,
   SiteSettings 1. Columns match the MySQL schema; no value exceeds its
   column length. Extra Neon sample table `playing_with_neon` is skipped by
   `import-data.mjs`. The Render service is named **ImadiTechnologies** in the
   dashboard (not imadi-platform-api). Render also shows a separate PostgreSQL
   `imadi-db` "Suspended by Render" — not used by this site; leave it alone.
   Re-export right before the domain switch (step 6).
2. **Create the MySQL baseline migration** (needs Prisma engines, which this
   machine has): move the old PostgreSQL migrations out of the way
   (they stay in git history on `main`), then
   `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script -o prisma/migrations/0_init_mysql/migration.sql`
   and set `prisma/migrations/migration_lock.toml` to `provider = "mysql"`.
   Then `npx prisma generate && npm run build` must pass.
   **Done 2026-12-10:** PostgreSQL migrations moved to
   `prisma/postgres-migrations-archive/`; `prisma/migrations/0_init_mysql/`
   created (8 tables, utf8mb4); lock set to mysql; generate + build pass.
   Note: `_backup/imadi-db-backup-2026-12-09...json` is from the OLD Neon
   database (4 migrations, 2 case studies, 5 posts) — not the live backup.
3. **hPanel (owner clicks; Cloudflare blocks the in-app browser).**
   - The owner's Websites page shows: `imadi-technologies.com` as a
     **WordPress** site (unknown purpose — ask before touching it) and two empty
     "Coming soon" sites on temporary domains. Do not modify any of them
     without asking.
   - Create a MySQL database + user (owner sets the password).
   - Create a Node.js web app (Websites → Web Apps) on a **temporary**
     Hostinger domain. Node 22. Build: `npm run build:hostinger`.
     Entry file: `dist/src/server.js`. Deploy by zip upload (no `.env`,
     no `node_modules`, no `_backup`) or by connecting this branch on GitHub
     (only if the owner agrees to push the branch).
   - Environment variables (owner pastes values): `DATABASE_URL`
     (`mysql://USER:PASSWORD@127.0.0.1:3306/DBNAME`), `SESSION_SECRET`,
     `NODE_ENV=production`, `ALLOWED_ORIGINS` (temporary domain +
     `https://imadi-technologies.com`), `PUBLIC_SITE_URL`, `COOKIE_SECURE=true`,
     `TRUST_PROXY=1`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`,
     `SMTP_FROM`, `SALES_NOTIFICATION_EMAIL`, `MEDIA_UPLOAD_DIR`. Copy the
     non-database values from Render's Environment page.
4. **Import data.** Enable Remote MySQL for the owner's IP in hPanel (or run
   over SSH on Hostinger), point `DATABASE_URL` at the Hostinger database, and
   run the import against the live backup (with the **MySQL** Prisma client
   generated). Must end with `VERIFY OK`.
5. **Test on the temporary address**: every page (desktop + mobile), no broken
   links/assets, admin login, every admin section, blog/case-study CRUD,
   contact form + email, newsletter subscribe/unsubscribe, password reset,
   image upload survives a redeploy, HTTPS. Report real results only.
6. **Domain switch — only with explicit approval.** Re-sync data first (Render
   keeps receiving enquiries until the switch). Change only `@`/`www` website
   records; leave every email record. Keep Render + GitHub Pages running as a
   fallback until the owner approves retiring them.
7. After approval: disable the GitHub Pages workflow, retire Render.
