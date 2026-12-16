import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

const { sendInquiryReply, db } = vi.hoisted(() => {
    process.env.SESSION_SECRET = 'test-secret-that-is-long-enough-for-tests';
    return {
        sendInquiryReply: vi.fn(),
        db: {
            contactInquiry: { findUnique: vi.fn(), update: vi.fn(), findMany: vi.fn() },
            auditLog: { create: vi.fn(), findMany: vi.fn() },
        },
    };
});
vi.mock('../src/mail.js', () => ({ sendInquiryReply, notifyContact: vi.fn(), sendNewsletterConfirmation: vi.fn(), sendPasswordReset: vi.fn() }));
vi.mock('@prisma/client', () => ({
    AdminRole: { super_admin: 'super_admin', editor: 'editor', sales: 'sales' },
    ContentStatus: { published: 'published' },
    PrismaClient: class { contactInquiry = db.contactInquiry; auditLog = db.auditLog; },
}));

const body = { subject: 'Your enquiry', message: 'Hi Sara,\n\nThanks & speak soon.' };
async function call(role: string | null, payload: object = body, csrf = 'token') {
    const { app } = await import('../src/app.js');
    const request = (await import('supertest')).default;
    const cookies = ['imadi_csrf=token'];
    if (role) cookies.push(`imadi_session=${jwt.sign({ id: 'u1', role, email: 'a@example.com' }, process.env.SESSION_SECRET!)}`);
    return request(app).post('/api/admin/inquiries/i1/reply').set('Cookie', cookies).set('x-csrf-token', csrf).send(payload);
}

describe('replying to an inquiry', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        db.contactInquiry.findUnique.mockResolvedValue({ id: 'i1', workEmail: 'sara@example.com', status: 'new' });
    });

    it('emails the customer, records the reply and marks a new inquiry contacted', async () => {
        expect((await call('sales')).status).toBe(200);
        expect(sendInquiryReply).toHaveBeenCalledExactlyOnceWith('sara@example.com', body.subject, body.message);
        expect(db.auditLog.create.mock.calls[0][0].data).toMatchObject({ actorId: 'u1', action: 'inquiry.replied', entityId: 'i1', metadata: body });
        expect(db.contactInquiry.update).toHaveBeenCalledWith({ where: { id: 'i1' }, data: { status: 'contacted' } });
    });

    it('leaves a later status alone', async () => {
        db.contactInquiry.findUnique.mockResolvedValue({ id: 'i1', workEmail: 'sara@example.com', status: 'won' });
        expect((await call('super_admin')).status).toBe(200);
        expect(db.contactInquiry.update).not.toHaveBeenCalled();
    });

    it('reports a failed send and records nothing', async () => {
        sendInquiryReply.mockRejectedValue(new Error('SMTP down'));
        expect((await call('sales')).status).toBe(502);
        expect(db.auditLog.create).not.toHaveBeenCalled();
        expect(db.contactInquiry.update).not.toHaveBeenCalled();
    });

    it('still reports success when only the record keeping fails', async () => {
        db.auditLog.create.mockRejectedValue(new Error('db down'));
        expect((await call('sales')).status).toBe(200);
    });

    it('sends nothing without sign-in, permission, a CSRF token, a message or an inquiry', async () => {
        expect((await call(null)).status).toBe(401);
        expect((await call('editor')).status).toBe(403);
        expect((await call('sales', body, 'wrong')).status).toBe(403);
        expect((await call('sales', { subject: 'Hi', message: ' ' })).status).toBe(422);
        db.contactInquiry.findUnique.mockResolvedValue(null);
        expect((await call('sales')).status).toBe(404);
        expect(sendInquiryReply).not.toHaveBeenCalled();
    });

    it('lists past replies with each inquiry', async () => {
        db.contactInquiry.findMany.mockResolvedValue([{ id: 'i1' }, { id: 'i2' }]);
        db.auditLog.findMany.mockResolvedValue([{ entityId: 'i1', metadata: body, createdAt: new Date(), actor: { fullName: 'Admin' } }]);
        const { app } = await import('../src/app.js');
        const request = (await import('supertest')).default;
        const response = await request(app).get('/api/admin/inquiries').set('Cookie', `imadi_session=${jwt.sign({ id: 'u1', role: 'sales' }, process.env.SESSION_SECRET!)}`);
        expect(response.body.data[0].replies[0]).toMatchObject({ ...body, sentBy: 'Admin' });
        expect(response.body.data[1].replies).toEqual([]);
    });
});
