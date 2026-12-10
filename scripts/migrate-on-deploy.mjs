// Runs automatically after `npm run build` (npm's "postbuild" hook).
// Hostinger's build command can only be `npm run build`, so database
// migrations are applied here — but only when the host opts in with
// RUN_MIGRATIONS_ON_BUILD=1. Local builds are unaffected.
// `prisma migrate deploy` only applies pending migrations; it never resets
// or drops data.
import { execSync } from 'node:child_process';

if (process.env.RUN_MIGRATIONS_ON_BUILD !== '1') {
    console.log('postbuild: RUN_MIGRATIONS_ON_BUILD is not 1, skipping database migrations.');
    process.exit(0);
}

console.log('postbuild: applying database migrations (prisma migrate deploy)...');
execSync('npx prisma migrate deploy', { stdio: 'inherit' });
