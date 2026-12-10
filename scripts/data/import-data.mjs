// Copies a backup made by export-data.mjs into an EMPTY database, then checks
// every record against the backup. It refuses to run if any table already
// has rows, so it can never overwrite existing data.
// Usage:  node scripts/data/import-data.mjs _backup/<file>.json
//         node scripts/data/import-data.mjs _backup/<file>.json --verify-only
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { PrismaClient, Prisma } from '@prisma/client';

const [file, flag] = process.argv.slice(2);
if (!file) { console.error('Give the backup file path.'); process.exit(1); }
const verifyOnly = flag === '--verify-only';
const backup = JSON.parse(readFileSync(file, 'utf8'));
const prisma = new PrismaClient();
const dmmf = Object.fromEntries(Prisma.dmmf.datamodel.models.map((m) => [m.name, m]));
const delegate = (name) => prisma[name[0].toLowerCase() + name.slice(1)];

// Parents before children so foreign keys are satisfied.
const order = ['AdminUser', 'PasswordResetToken', 'ContactInquiry', 'NewsletterSubscriber', 'BlogPost', 'CaseStudy', 'SiteSettings', 'AuditLog'];
// Prisma's own bookkeeping tables (e.g. _prisma_migrations) are not data.
// Neon creates a sample table `playing_with_neon` in new projects; not app data.
const ignored = ['playing_with_neon'];
const missing = Object.keys(backup.tables).filter((t) => !t.startsWith('_') && !order.includes(t) && !ignored.includes(t));
if (missing.length) throw new Error(`Backup has tables this script does not know: ${missing.join(', ')}`);

function toRow(model, row) {
    const out = {};
    for (const f of dmmf[model].fields) {
        if (f.kind === 'object') continue;
        let v = row[f.name];
        if (v === undefined) continue;
        if (f.type === 'DateTime' && v !== null) v = new Date(v);
        if (f.type === 'Json' && v === null) v = Prisma.DbNull;
        if (f.isList && v !== null) v = v; // lists are stored as JSON arrays now
        out[f.name] = v;
    }
    return out;
}

const norm = (v) => JSON.stringify(v, (_k, x) => (x instanceof Date ? x.toISOString() : x));
function sameRow(model, a, b) {
    const diffs = [];
    for (const f of dmmf[model].fields) {
        if (f.kind === 'object') continue;
        const x = a[f.name] === undefined ? null : a[f.name];
        let y = b[f.name] === undefined ? null : b[f.name];
        if (f.type === 'DateTime' && y !== null) y = new Date(y).toISOString();
        const xs = f.type === 'DateTime' && x !== null ? new Date(x).toISOString() : x;
        if (norm(xs) !== norm(y)) diffs.push(f.name);
    }
    return diffs;
}

try {
    if (!verifyOnly) {
        for (const t of order) {
            const n = await delegate(t).count();
            if (n > 0) throw new Error(`Table ${t} already has ${n} rows. Import only runs into an empty database.`);
        }
        await prisma.$transaction(async (tx) => {
            for (const t of order) {
                const rows = (backup.tables[t] || []).map((r) => toRow(t, r));
                if (rows.length) await tx[t[0].toLowerCase() + t.slice(1)].createMany({ data: rows });
                console.log(`Imported ${rows.length} ${t}`);
            }
        }, { timeout: 120_000 });
    }
    let problems = 0;
    for (const t of order) {
        const src = backup.tables[t] || [];
        const dst = await delegate(t).findMany();
        const byId = new Map(dst.map((r) => [String(r.id), r]));
        let bad = 0;
        for (const r of src) {
            const d = byId.get(String(r.id));
            if (!d) { bad++; console.log(`  ${t} ${r.id}: missing`); continue; }
            const diffs = sameRow(t, r, d);
            if (diffs.length) { bad++; console.log(`  ${t} ${r.id}: differs in ${diffs.join(', ')}`); }
        }
        problems += bad + Math.abs(dst.length - src.length);
        console.log(`${t}: backup ${src.length}, database ${dst.length}, mismatched ${bad}`);
    }
    console.log(problems ? `VERIFY FAILED: ${problems} problem(s)` : 'VERIFY OK: every record matches the backup');
    if (problems) process.exitCode = 2;
} finally {
    await prisma.$disconnect();
}
