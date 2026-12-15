import { describe, it, expect, vi } from 'vitest';

process.env.PUBLIC_SITE_URL = 'https://imadi-technologies.com';

const now = new Date('2026-12-01T10:00:00Z');

const caseItem = { slug: 'maflow', title: 'Maflow SaaS', clientName: null, industry: 'ERP', projectType: null, featured: false, summary: null, challenge: 'Spreadsheets everywhere.', opportunity: null, solution: 'A shared system.', outcomes: 'It is live.', technologies: ['React'], impactHeadline: null, coverImageUrl: null, seoTitle: null, seoDescription: null, publishedAt: now, updatedAt: now };

vi.mock('@prisma/client', () => ({
    AdminRole: { super_admin: 'super_admin', editor: 'editor', sales: 'sales' },
    ContentStatus: { published: 'published' },
    PrismaClient: class {
        siteSettings = {
            findUnique: vi.fn().mockResolvedValue({
                id: 1, companyName: 'Imadi Technologies', logoUrl: null, primaryEmail: 'team@example.com',
                phoneNumber: '0300', address: 'Karachi', consultationCTA: null, analyticsId: null,
                metaDefaults: {}, notificationEmails: ['private@example.com'],
                socialLinks: {
                    linkedin: 'https://linkedin.com/company/x',
                    portfolioCofounder: 'https://burhanuddin.imadi-technologies.com/',
                    linkedinFounder: 'https://www.linkedin.com/in/someone-else/',
                    portfolioFounder: 'https://someone-else.example.com/',
                    erpUrl: '',
                },
            }),
        };
        blogPost = {
            findMany: vi.fn().mockResolvedValue([{ slug: 'ai-agents', title: 'AI agents', excerpt: 'What agents do.', category: 'AI', publishedAt: now, updatedAt: now }]),
            findFirst: vi.fn(async ({ where }: { where: { slug: string } }) => (where.slug === 'ai-agents'
                ? { slug: 'ai-agents', content: 'Intro line.\n\nThe Real Question\n\nIt **matters** <b>. \uE200cite\uE202turn0news24\uE201\n\nfirst point\n\nsecond point', title: 'AI agents <explained>', excerpt: 'What agents do.', seoTitle: null, seoDescription: null, coverImageUrl: '/uploads/cover.png', publishedAt: now, updatedAt: now, category: 'AI' }
                : null)),
        };
        caseStudy = {
            findMany: vi.fn().mockResolvedValue([caseItem]),
            findFirst: vi.fn(async ({ where }: { where: { slug: string } }) => (where.slug === 'maflow' ? caseItem : null)),
        };
    },
}));

const load = async () => {
    const { app } = await import('../src/app.js');
    const request = (await import('supertest')).default;
    return request(app);
};

describe('public settings', () => {
    it('returns only public fields and known link keys', async () => {
        const response = await (await load()).get('/api/settings/public');
        expect(response.status).toBe(200);
        const data = response.body.data;
        expect(data.notificationEmails).toBeUndefined();
        expect(data.metaDefaults).toBeUndefined();
        expect(data.socialLinks).toEqual({
            linkedin: 'https://linkedin.com/company/x',
            portfolioCofounder: 'https://burhanuddin.imadi-technologies.com/',
        });
    });
});

describe('SEO pages', () => {
    it('adds a canonical URL to static pages', async () => {
        const response = await (await load()).get('/about/?utm_source=x');
        expect(response.status).toBe(200);
        expect(response.text).toContain('<link rel="canonical" href="https://imadi-technologies.com/about/">');
    });

    it('redirects a page without its trailing slash, keeping the query', async () => {
        const response = await (await load()).get('/about?x=1');
        expect(response.status).toBe(301);
        expect(response.headers.location).toBe('/about/?x=1');
    });

    it('returns a real 404 for unknown pages', async () => {
        const response = await (await load()).get('/no-such-page/');
        expect(response.status).toBe(404);
        expect(response.text).toContain('Page not found');
    });

    it('does not let a path escape the public folder', async () => {
        const response = await (await load()).get('/about/..%2f..%2f..%2fsrc/');
        expect(response.status).toBe(404);
    });

    it('renders article titles, descriptions and structured data in the HTML', async () => {
        const response = await (await load()).get('/article/?slug=ai-agents');
        expect(response.status).toBe(200);
        expect(response.text).toContain('<title>AI agents &lt;explained&gt; | Imadi Technologies</title>');
        expect(response.text).toContain('<meta name="description" content="What agents do.">');
        expect(response.text).toContain('href="https://imadi-technologies.com/article/?slug=ai-agents"');
        expect(response.text).toContain('content="https://imadi-technologies.com/uploads/cover.png"');
        expect(response.text).toContain('"@type":"BlogPosting"');
        expect(response.text).not.toContain('"headline":"AI agents <explained>"');
    });

    it('returns 404 for an unknown or missing article slug', async () => {
        const agent = await load();
        expect((await agent.get('/article/?slug=missing')).status).toBe(404);
        expect((await agent.get('/case-study/?slug=missing')).status).toBe(404);
        expect((await agent.get('/article/')).status).toBe(404);
    });

    it('marks the admin panel as not for indexing', async () => {
        const response = await (await load()).get('/admin/');
        expect(response.headers['x-robots-tag']).toContain('noindex');
    });

    it('lists pages, articles and case studies in the sitemap', async () => {
        const response = await (await load()).get('/sitemap.xml');
        expect(response.status).toBe(200);
        expect(response.text).toContain('<loc>https://imadi-technologies.com/ai-lab/</loc>');
        expect(response.text).toContain('<loc>https://imadi-technologies.com/article/?slug=ai-agents</loc><lastmod>2026-12-01</lastmod>');
        expect(response.text).toContain('<loc>https://imadi-technologies.com/case-study/?slug=maflow</loc>');
    });

    it('renders article text without JavaScript and without citation markers', async () => {
        const { text } = await (await load()).get('/article/?slug=ai-agents');
        expect(text).toContain('<h1>AI agents &lt;explained&gt;</h1>');
        expect(text).toContain('<h2>The Real Question</h2>');
        expect(text).toContain('<p>It <strong>matters</strong> &lt;b&gt;.</p>');
        expect(text).toContain('<li>first point</li><li>second point</li>');
        expect(text).not.toContain('turn0news24');
        expect(text).not.toContain('Loading…');
        expect(text).not.toContain('id="article-title"');
    });

    it('renders case studies and leaves out empty sections', async () => {
        const { text } = await (await load()).get('/case-study/?slug=maflow');
        expect(text).toContain('<h1>Maflow SaaS</h1>');
        expect(text).toContain('01. The challenge');
        expect(text).toContain('It is live.');
        expect(text).not.toContain('Opportunity');
    });

    it('serves every service page with its questions in structured data', async () => {
        const { services } = await import('../src/services.js');
        const agent = await load();
        for (const service of services) {
            const { status, text } = await agent.get(`/solutions/${service.slug}/`);
            expect(status).toBe(200);
            expect(text).toContain(`<link rel="canonical" href="https://imadi-technologies.com/solutions/${service.slug}/">`);
            expect(text).toContain('"@type":"FAQPage"');
            for (const slug of service.related) expect(services.some((item) => item.slug === slug)).toBe(true);
        }
        expect((await agent.get('/solutions/nope/')).status).toBe(404);
        expect((await agent.get('/solutions/ai-agents')).headers.location).toBe('/solutions/ai-agents/');
    });

    it('sends www to the main address but leaves the API alone', async () => {
        const agent = await load();
        const page = await agent.get('/about/?a=1').set('Host', 'www.imadi-technologies.com');
        expect(page.status).toBe(301);
        expect(page.headers.location).toBe('https://imadi-technologies.com/about/?a=1');
        expect((await agent.get('/api/settings/public').set('Host', 'www.imadi-technologies.com')).status).toBe(200);
    });

    it('lists services and content in llms.txt', async () => {
        const { text } = await (await load()).get('/llms.txt');
        expect(text).toContain('https://imadi-technologies.com/solutions/whatsapp-automation/');
        expect(text).toContain('https://imadi-technologies.com/article/?slug=ai-agents');
    });

    it('describes the company on the homepage without private data', async () => {
        const { text } = await (await load()).get('/');
        expect(text).toContain('"@type":"ProfessionalService"');
        expect(text).toContain('Maflow SaaS');
        expect(text).not.toContain('private@example.com');
        expect(text).not.toContain('someone-else');
    });
});
