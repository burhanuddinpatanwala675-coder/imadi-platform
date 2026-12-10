// Empties the app tables of the Hostinger MySQL database so a fresh backup
// can be imported with import-data.mjs (which only runs into an empty
// database). Used once, just before the domain switch, to replace test data
// with the latest live data.
//
// Safety:
// - Only runs against MySQL (never the old PostgreSQL/Neon database).
// - You must repeat the database name: --confirm=<name from DATABASE_URL>.
// - It saves everything it is about to delete to _backup/ first.
// - Prisma's _prisma_migrations table is left alone, so the schema stays.
// Usage:  node scripts/data/clear-app-tables.mjs --confirm=<database name>
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const url = new URL(process.env.DATABASE_URL || 'missing://');
if (url.protocol !== 'mysql:') {
    console.error(`Refusing: DATABASE_URL is ${url.protocol} not mysql:. This only clears the Hostinger MySQL database.`);
    process.exit(1);
}
const dbName = url.pathname.replace(/^\//, '');
const confirm = (process.argv.find((a) => a.startsWith('--confirm=')) || '').slice('--confirm='.length);
if (confirm !== dbName) {
    console.error(`Refusing: repeat the database name to confirm, e.g. --confirm=${dbName}`);
    process.exit(1);
}

// Children before parents so foreign keys are satisfied (reverse of import).
const order = ['AuditLog', 'SiteSettings', 'CaseStudy', 'BlogPost', 'NewsletterSubscriber', 'ContactInquiry', 'PasswordResetToken', 'AdminUser'];
const prisma = new PrismaClient();
const delegate = (name) => prisma[name[0].toLowerCase() + name.slice(1)];

try {
    const saved = { createdAt: new Date().toISOString(), database: dbName, tables: {} };
    for (const t of order) saved.tables[t] = await delegate(t).findMany();
    mkdirSync('_backup', { recursive: true });
    const file = `_backup/hostinger-before-clear-${saved.createdAt.replace(/[:.]/g, '-')}.json`;
    writeFileSync(file, JSON.stringify(saved, null, 2));
    console.log(`Saved current contents to ${file}`);

    await prisma.$transaction(async (tx) => {
        for (const t of order) {
            const { count } = await tx[t[0].toLowerCase() + t.slice(1)].deleteMany();
            console.log(`Cleared ${count} ${t}`);
        }
    }, { timeout: 120_000 });

    for (const t of order) {
        const n = await delegate(t).count();
        if (n) throw new Error(`${t} still has ${n} rows`);
    }
    console.log('CLEAR OK: all app tables are empty; ready for import-data.mjs');
} finally {
    await prisma.$disconnect();
}
