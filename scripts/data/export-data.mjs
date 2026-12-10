// Read-only backup of EVERY table exactly as it exists in the database
// (including Prisma's migration history), whatever the code's schema says.
// Usage (from the project folder):  node scripts/data/export-data.mjs
// Uses DATABASE_URL from .env. Writes to _backup/ (ignored by git).
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const backup = { exportedAt: new Date().toISOString(), source: 'postgresql', tables: {}, columns: {}, counts: {} };
try {
    const tables = await prisma.$queryRawUnsafe(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`);
    for (const { table_name: t } of tables) {
        const cols = await prisma.$queryRawUnsafe(
            `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`, t);
        backup.columns[t] = cols.map((c) => `${c.column_name} (${c.data_type})`);
        const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "${t.replace(/"/g, '""')}"`);
        backup.tables[t] = rows;
        backup.counts[t] = rows.length;
    }
    mkdirSync('_backup', { recursive: true });
    const file = path.join('_backup', `imadi-db-backup-${backup.exportedAt.replace(/[:.]/g, '-')}.json`);
    writeFileSync(file, JSON.stringify(backup, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
    console.log('Backup written to', file);
    console.table(backup.counts);
    const mig = backup.tables._prisma_migrations || [];
    console.log('Migrations applied in this database:');
    for (const m of mig.sort((a, b) => String(a.migration_name).localeCompare(String(b.migration_name))))
        console.log(' ', m.migration_name, m.finished_at ? 'applied' : 'NOT FINISHED', m.rolled_back_at ? '(rolled back)' : '');
} finally {
    await prisma.$disconnect();
}
