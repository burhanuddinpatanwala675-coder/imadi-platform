import 'dotenv/config';

import { notifyContact, sendNewsletterConfirmation, sendPasswordReset } from './mail.js';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { PrismaClient, AdminRole, ContentStatus, SubscriberStatus, Prisma } from '@prisma/client';
import { z, ZodError } from 'zod';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerUi from 'swagger-ui-express';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';

export const prisma = new PrismaClient();
export const app = express();

const production = process.env.NODE_ENV === 'production';

const defaultSessionSecret = 'development-only-secret-change-me';
const secret = process.env.SESSION_SECRET || defaultSessionSecret;
const cookieSecure = process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : production;
const defaultPublicSiteUrl = production
    ? 'https://imadi-technologies.netlify.app'
    : 'http://localhost:3000';
const publicSiteUrl = (process.env.PUBLIC_SITE_URL || defaultPublicSiteUrl).replace(/\/$/, '');

// The link settings the site and admin panel know about. Keep in step with
// the PATCH /api/admin/settings schema and socialLinkTargets in site.js.
const publicSocialLinkKeys = [
    'linkedin', 'x', 'linkedinCofounder', 'portfolioCofounder', 'instagram', 'facebook',
    'tiktok', 'youtube', 'maflowUrl', 'hercommerceUrl', 'salesEngineUrl', 'erpUrl',
] as const;

// Indexable static pages, listed in the sitemap (articles and case studies
// are added from the database).
const sitemapPages = [
    '/', '/about/', '/solutions/', '/products/', '/expertise/', '/process/', '/how-we-build/',
    '/build-vs-buy/', '/case-studies/', '/insights/', '/ai-lab/', '/ai-demo/', '/assessment/',
    '/roi-calculator/', '/careers/', '/contact/', '/privacy/', '/terms/',
];

const escapeHtml = (value: string) => value
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const escapeXml = escapeHtml;

const origins = (
    process.env.ALLOWED_ORIGINS || (production
        ? 'https://imadi-technologies.netlify.app'
        : 'http://localhost:3000')
)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

if (production) {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL must be configured in production.');
    }

    if (secret === defaultSessionSecret || secret.length < 32) {
        throw new Error('SESSION_SECRET must be a unique value of at least 32 characters in production.');
    }

    if (!cookieSecure) {
        throw new Error('COOKIE_SECURE must be true in production.');
    }

    if (origins.some((origin) => !origin.startsWith('https://'))) {
        throw new Error('ALLOWED_ORIGINS must contain explicit HTTPS origins in production.');
    }

    if (!publicSiteUrl.startsWith('https://')) {
        throw new Error('PUBLIC_SITE_URL must be the public HTTPS website address in production.');
    }

    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
        console.warn('SMTP is not configured: contact, newsletter, and password-reset emails will not be sent.');
    }
}

app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));

app.use(
    helmet({
        contentSecurityPolicy: production ? undefined : false,
    })
);

const corsOptions = {
    origin: origins,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
};

// Handle browser preflight requests before parsing a body or applying rate
// limits. This is especially important when the static Netlify site calls the
// API on a different origin.
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

app.use(express.json({ limit: '8mb' }));
app.use(cookieParser());

// TEMPORARY (2026-12-12): shows the caller's own IP as the app sees it, to
// find the header Hostinger's CDN uses. Remove once rate limiting is fixed.
app.get('/api/_client-ip', (req, res) => {
    const ipHeaders = Object.fromEntries(Object.entries(req.headers).filter(([k]) => /ip|forwarded|client|real|cdn|via/i.test(k)));
    res.json({ ip: req.ip, ips: req.ips, remote: req.socket.remoteAddress, ipHeaders });
});

app.use(
    rateLimit({
        windowMs: 15 * 60_000,
        limit: 300,
        standardHeaders: true,
        legacyHeaders: false,
    })
);


const openApi = {
    openapi: '3.0.3',
    info: {
        title: 'Imadi Technologies API',
        version: '1.0.0',
    },
    paths: {
        '/api/contact': {
            post: {
                summary: 'Submit contact enquiry',
            },
        },
        '/api/newsletter/subscribe': {
            post: {
                summary: 'Subscribe newsletter',
            },
        },
        '/api/blog': {
            get: {
                summary: 'List published posts',
            },
        },
        '/api/admin/auth/login': {
            post: {
                summary: 'Administrator login',
            },
        },
        '/api/admin/dashboard': {
            get: {
                summary: 'Dashboard',
                security: [{ cookieAuth: [] }],
            },
        },
    },
    components: {
        securitySchemes: {
            cookieAuth: {
                type: 'apiKey',
                in: 'cookie',
                name: 'imadi_session',
            },
        },
    },
};


app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApi)
);

app.get('/api/openapi.json', (_req, res) => {
    res.json(openApi);
});


type AuthRequest = Request & {
    user?: {
        id: string;
        role: AdminRole;
        email: string;
    };
};


const success = (
    res: Response,
    data: unknown,
    status = 200
) =>
    res.status(status).json({
        success: true,
        data,
    });


const fail = (
    res: Response,
    code: string,
    message: string,
    status = 400
) =>
    res.status(status).json({
        success: false,
        error: {
            code,
            message,
        },
    });


const clean = (value: string) =>
    value.trim().replace(/[<>]/g, '');


const text = z
    .string()
    .trim()
    .min(1)
    .max(500)
    .transform(clean);


const email = z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase());


// Accepts either a full absolute URL (https://...) or the site-relative
// path returned by POST /api/admin/media (e.g. "/uploads/xyz.jpg"), since
// both are valid values for an <img src> and the upload endpoint only
// returns the latter.
const imageRef = z
    .string()
    .trim()
    .max(2048)
    .refine((value) => /^https?:\/\//i.test(value) || value.startsWith('/'), {
        message: 'Enter a valid image URL or upload an image.',
    });

// Value from an <input type="date"> (yyyy-mm-dd). Lets an editor choose the
// blog post / case study's publish date instead of it always being "now" —
// useful for backdating older work or keeping a specific publish order.
const publishDate = z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.')
    .optional();

const resolvePublishedAt = (status: ContentStatus, chosenDate?: string) =>
    status === ContentStatus.published
        ? new Date(chosenDate ? `${chosenDate}T00:00:00.000Z` : Date.now())
        : null;

// Optional per-page SEO overrides. Search engines truncate around these
// lengths, so cap them here rather than letting an editor write something
// that just gets cut off in results.
const seoTitle = z.string().trim().max(70).nullable().optional();
const seoDescription = z.string().trim().max(160).nullable().optional();


const contactSchema = z.object({
    name: text,
    workEmail: email,
    companyName: text,
    phoneNumber: z.string().max(50).optional(),
    projectType: text,
    // The contact page asks for (and requires) a budget, but the assessment
    // and Maflow walkthrough forms post here without one, so it is optional
    // at the API. A blank value is stored as "not given".
    budgetRange: z.string().trim().max(120).transform(clean)
        .optional().transform((v) => v || undefined),
    message: z.string().trim().min(10).max(5000).transform(clean),
    sourcePage: z.string().max(512).default('/'),
    website: z.string().trim().max(300).optional(),
    toolsUsed: z.string().trim().max(500).optional(),
    timeline: z.string().max(120).optional(),
    honeypot: z.string().max(0).optional(),
});


const subscriberSchema = z.object({
    email,
    firstName: z.string().trim().max(100).optional(),
    consent: z.literal(true),
    honeypot: z.string().max(0).optional(),
});


function requireAuth(
    roles?: AdminRole[]
) {
    return (
        req: AuthRequest,
        res: Response,
        next: NextFunction
    ) => {
        try {
            const token = req.cookies.imadi_session;

            if (!token) {
                return fail(
                    res,
                    'UNAUTHENTICATED',
                    'Sign in required.',
                    401
                );
            }


            const user =
                jwt.verify(token, secret) as AuthRequest['user'];


            if (!user) {
                return fail(
                    res,
                    'UNAUTHENTICATED',
                    'Session invalid.',
                    401
                );
            }


            if (
                roles &&
                !roles.includes(user.role)
            ) {
                return fail(
                    res,
                    'FORBIDDEN',
                    'Insufficient permissions.',
                    403
                );
            }


            req.user = user;

            next();

        } catch {
            return fail(
                res,
                'UNAUTHENTICATED',
                'Session is invalid or expired.',
                401
            );
        }
    };
}

app.post(
    '/api/admin/blog',
    csrf,
    requireAuth([AdminRole.super_admin, AdminRole.editor]),
    async (req, res, next: NextFunction) => {
        try {
            const schema = z.object({
                title: z.string().min(3),
                slug: z.string().min(3),
                excerpt: z.string().min(10),
                content: z.string().min(10),
                category: z.string().min(2).max(100).default('Technology'),
                status: z.nativeEnum(ContentStatus).default(ContentStatus.draft),
                tags: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
                coverImageUrl: imageRef.nullable().optional(),
                publishedAt: publishDate,
                seoTitle,
                seoDescription,
            });

            const data = schema.parse(req.body);

            const post = await prisma.blogPost.create({
                data: {
                    title: data.title,
                    slug: data.slug,
                    excerpt: data.excerpt,
                    content: data.content,
                    category: data.category,
                    tags: data.tags,
                    coverImageUrl: data.coverImageUrl,
                    status: data.status,
                    publishedAt: resolvePublishedAt(data.status, data.publishedAt),
                    seoTitle: data.seoTitle,
                    seoDescription: data.seoDescription,
                    author: {
                        connect: {
                            id: req.user!.id
                        }
                    }
                }
            });

            return res.json({
                success: true,
                post
            });

        } catch (error) {
            console.error('BLOG CREATE ERROR:', error);
            next(error);
        }
    }
);
app.delete(
    '/api/admin/blog/:id',
    csrf,
    requireAuth([AdminRole.super_admin, AdminRole.editor]),
    async (req, res, next: NextFunction) => {

        try {

            await prisma.blogPost.delete({
                where: {
                    id: String(req.params.id)
                }
            });

            return res.json({
                success: true
            });

        } catch (error) {

            console.error('BLOG DELETE ERROR:', error);
            next(error);

        }

    }
);
function csrf(
    req: Request,
    res: Response,
    next: NextFunction
) {

    if (
        ['GET', 'HEAD', 'OPTIONS']
            .includes(req.method)
    ) {
        return next();
    }


    const token = req.header('x-csrf-token');


    if (
        !token ||
        token !== req.cookies.imadi_csrf
    ) {
        return fail(
            res,
            'CSRF_INVALID',
            'CSRF token is missing or invalid.',
            403
        );
    }


    next();
}


async function audit(
    req: AuthRequest,
    action: string,
    entityType?: string,
    entityId?: string,
    metadata?: Prisma.InputJsonValue) {

    await prisma.auditLog.create({
        data: {
            actorId: req.user?.id,
            action,
            entityType,
            entityId,
            metadata,
        },
    });

}


const publicLimiter = rateLimit({
    windowMs: 60 * 60_000,
    limit: 12,
    message: {
        success: false,
        error: {
            code: 'RATE_LIMITED',
            message:
                'Too many submissions. Please try again later.',
        },
    },
});


app.get(
    '/health',
    (_req, res) =>
        success(res, { status: 'ok' })
);

app.get(
    '/ready',
    async (_req, res) => {
        try {
            await prisma.$queryRawUnsafe('SELECT 1');
            return success(res, { status: 'ready', database: 'connected' });
        } catch {
            return fail(
                res,
                'DATABASE_UNAVAILABLE',
                'Database is unavailable.',
                503
            );
        }
    }
);


app.get(
    '/api/csrf',
    (_req, res) => {

        const token =
            crypto.randomBytes(32).toString('hex');


        res.cookie(
            'imadi_csrf',
            token,
            {
                httpOnly: false,
                sameSite: 'strict',
                secure: cookieSecure,
            }
        );


        success(res, { token });
    }
);


app.post(
    '/api/contact',
    publicLimiter,
    async (
        req,
        res,
        next
    ) => {

        try {

            const d =
                contactSchema.parse(req.body);


            if (d.honeypot) {
                return success(
                    res,
                    { accepted: true },
                    202
                );
            }


            const {
                honeypot,
                ...data
            } = d;


            const inquiry =
                await prisma.contactInquiry.create({
                    data,
                });


            void notifyContact(data)
                .catch(console.error);


            success(
                res,
                {
                    id: inquiry.id,
                    message:
                        'Thank you. Your enquiry has been received.',
                },
                201
            );

        } catch (e) {
            next(e);
        }

    }
);

app.post('/api/newsletter/unsubscribe', publicLimiter, async (req, res, next) => {
    try {
        const { token } = z.object({ token: z.string().length(48) }).parse(req.body);
        const item = await prisma.newsletterSubscriber.update({ where: { unsubscribeToken: token }, data: { status: SubscriberStatus.unsubscribed } });
        success(res, { unsubscribed: true, email: item.email });
    } catch (e) { next(e); }
});


app.post(
    '/api/newsletter/subscribe',
    publicLimiter,
    async (
        req,
        res,
        next
    ) => {

        try {

            const d =
                subscriberSchema.parse(req.body);


            if (d.honeypot) {
                return success(
                    res,
                    {
                        subscribed: true,
                    },
                    202
                );
            }


            const existing =
                await prisma.newsletterSubscriber.findUnique({
                    where: {
                        email: d.email,
                    },
                });


            if (
                existing?.status === 'active'
            ) {

                return success(
                    res,
                    {
                        subscribed: true,
                        message:
                            'You are already subscribed.',
                    }
                );

            }


            const subscriber =
                await prisma.newsletterSubscriber.upsert({
                    where: {
                        email: d.email,
                    },

                    update: {
                        status: 'active',
                        firstName: d.firstName,
                        consentAt: new Date(),
                    },

                    create: {
                        email: d.email,
                        firstName: d.firstName,
                        status: 'active',
                        consentAt: new Date(),
                        unsubscribeToken:
                            crypto
                                .randomBytes(24)
                                .toString('hex'),
                    },
                });


            success(
                res,
                {
                    id: subscriber.id,
                    subscribed: true,
                },
                201
            );

            void sendNewsletterConfirmation(subscriber.email, subscriber.firstName || undefined, `${publicSiteUrl}/unsubscribe.html?token=${subscriber.unsubscribeToken}`).catch(console.error);


        } catch (e) {
            next(e);
        }

    }
);

app.get('/api/case-studies', async (_req, res, next) => {
    try {
        const items = await prisma.caseStudy.findMany({
            where: { status: ContentStatus.published },
            orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }],
            select: { id: true, title: true, slug: true, clientName: true, industry: true, projectType: true, featured: true, challenge: true, solution: true, outcomes: true, technologies: true, impactHeadline: true, coverImageUrl: true, publishedAt: true },
        });
        success(res, { items });
    } catch (e) { next(e); }
});

app.get('/api/case-studies/:slug', async (req, res, next) => {
    try {
        const item = await prisma.caseStudy.findFirst({ where: { slug: String(req.params.slug), status: ContentStatus.published } });
        if (!item) return fail(res, 'NOT_FOUND', 'Case study not found.', 404);
        success(res, item);
    } catch (e) { next(e); }
});



app.get(
    '/api/blog',
    async (
        req,
        res,
        next
    ) => {

        try {

            const page =
                Math.max(
                    1,
                    Number(req.query.page) || 1
                );


            const limit =
                Math.min(
                    50,
                    Math.max(
                        1,
                        Number(req.query.limit) || 10
                    )
                );


            const category =
                typeof req.query.category === 'string'
                    ? req.query.category
                    : undefined;


            const search =
                typeof req.query.search === 'string'
                    ? req.query.search
                    : undefined;


            const where = {
                status: ContentStatus.published,

                ...(category
                    ? { category }
                    : {}),

                ...(search
                    ? {
                        OR: [
                            {
                                title: {
                                    contains: search,
                                },
                            },
                            {
                                excerpt: {
                                    contains: search,
                                },
                            },
                        ],
                    }
                    : {}),
            };


            const [
                items,
                total,
            ] =
                await prisma.$transaction([
                    prisma.blogPost.findMany({
                        where,
                        orderBy: {
                            publishedAt: 'desc',
                        },

                        skip:
                            (page - 1) * limit,

                        take: limit,

                        select: {
                            id: true,
                            title: true,
                            slug: true,
                            excerpt: true,
                            coverImageUrl: true,
                            category: true,
                            tags: true,
                            publishedAt: true,
                            status: true,
                        },
                    }),

                    prisma.blogPost.count({
                        where,
                    }),
                ]);


            success(
                res,
                {
                    items,

                    pagination: {
                        page,
                        limit,
                        total,
                        pages:
                            Math.ceil(
                                total / limit
                            ),
                    },
                }
            );


        } catch (e) {
            next(e);
        }

    }
);



app.get(
    '/api/blog/:slug',
    async (
        req,
        res,
        next
    ) => {

        try {

            const post =
                await prisma.blogPost.findFirst({
                    where: {
                        slug: req.params.slug,
                        status: ContentStatus.published,
                    },

                    include: {
                        author: {
                            select: {
                                fullName: true,
                            },
                        },
                    },
                });


            if (!post) {
                return fail(
                    res,
                    'NOT_FOUND',
                    'Post not found.',
                    404
                );
            }


            success(
                res,
                post
            );


        } catch (e) {
            next(e);
        }

    }
);



app.post(
    '/api/admin/auth/login',
    rateLimit({
        windowMs:
            15 * 60_000,
        limit: 8,
    }),

    async (
        req,
        res,
        next
    ) => {

        try {

            const d =
                z.object({
                    email,
                    password:
                        z.string()
                            .min(8)
                            .max(200),
                })
                    .parse(req.body);



            const user =
                await prisma.adminUser.findUnique({
                    where: {
                        email: d.email,
                    },
                });



            const bcrypt =
                await import('bcryptjs');



            if (
                !user ||
                !(await bcrypt.compare(
                    d.password,
                    user.passwordHash
                ))
            ) {

                return fail(
                    res,
                    'INVALID_CREDENTIALS',
                    'Invalid email or password.',
                    401
                );

            }



            await prisma.adminUser.update({
                where: {
                    id: user.id,
                },

                data: {
                    lastLoginAt:
                        new Date(),
                },
            });



            const token =
                jwt.sign(
                    {
                        id: user.id,
                        role: user.role,
                        email: user.email,
                    },

                    secret,

                    {
                        expiresIn: '8h',
                    }
                );



            res.cookie(
                'imadi_session',
                token,
                {
                    httpOnly: true,
                    secure: cookieSecure,
                    sameSite: 'strict',
                    maxAge:
                        8 * 60 * 60_000,
                }
            );



            await prisma.auditLog.create({
                data: {
                    actorId: user.id,
                    action:
                        'admin.login',
                },
            });



            success(
                res,
                {
                    user: {
                        id: user.id,
                        fullName: user.fullName,
                        email: user.email,
                        role: user.role,
                    },
                }
            );


        } catch (e) {
            next(e);
        }

    }
);



app.post(
    '/api/admin/auth/logout',
    csrf,
    requireAuth(),

    async (
        req: AuthRequest,
        res,
        next
    ) => {

        try {

            res.clearCookie(
                'imadi_session'
            );


            await audit(
                req,
                'admin.logout'
            );


            success(
                res,
                {
                    loggedOut: true,
                }
            );


        } catch (e) {
            next(e);
        }

    }
);

app.post('/api/admin/auth/forgot-password', rateLimit({ windowMs: 15 * 60_000, limit: 5 }), async (req, res, next) => {
    try {
        const { email: requestedEmail } = z.object({ email }).parse(req.body);
        const user = await prisma.adminUser.findUnique({ where: { email: requestedEmail } });
        if (user) {
            const rawToken = crypto.randomBytes(32).toString('hex');
            await prisma.passwordResetToken.deleteMany({ where: { adminUserId: user.id, usedAt: null } });
            await prisma.passwordResetToken.create({ data: { adminUserId: user.id, tokenHash: crypto.createHash('sha256').update(rawToken).digest('hex'), expiresAt: new Date(Date.now() + 30 * 60_000) } });
            void sendPasswordReset(user.email, `${publicSiteUrl}/admin/reset-password.html?token=${rawToken}`).catch(console.error);
        }
        success(res, { requested: true, message: 'If an account exists, a reset link has been sent.' });
    } catch (e) { next(e); }
});

app.post('/api/admin/auth/reset-password', rateLimit({ windowMs: 15 * 60_000, limit: 5 }), async (req, res, next) => {
    try {
        const data = z.object({ token: z.string().length(64), password: z.string().min(12).max(200) }).parse(req.body);
        const tokenHash = crypto.createHash('sha256').update(data.token).digest('hex');
        const record = await prisma.passwordResetToken.findFirst({ where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } }, include: { adminUser: true } });
        if (!record) return fail(res, 'RESET_INVALID', 'This password-reset link is invalid or expired.', 400);
        const bcrypt = await import('bcryptjs');
        await prisma.$transaction([prisma.adminUser.update({ where: { id: record.adminUserId }, data: { passwordHash: await bcrypt.hash(data.password, 12) } }), prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } })]);
        success(res, { reset: true });
    } catch (e) { next(e); }
});

app.get(
    '/api/settings/public',
    async (req, res, next) => {
        try {

            const settings =
                await prisma.siteSettings.findUnique({
                    where: {
                        id: 1
                    }
                });

            // Only what the public pages use. Internal fields (notification
            // emails, metadata) and stale link keys left in the stored JSON
            // never reach visitors.
            const stored = (settings?.socialLinks ?? {}) as Record<string, unknown>;
            const socialLinks = Object.fromEntries(
                publicSocialLinkKeys
                    .filter((key) => typeof stored[key] === 'string' && stored[key])
                    .map((key) => [key, stored[key]])
            );

            res.json({
                success: true,
                data: settings && {
                    companyName: settings.companyName,
                    logoUrl: settings.logoUrl,
                    primaryEmail: settings.primaryEmail,
                    phoneNumber: settings.phoneNumber,
                    address: settings.address,
                    consultationCTA: settings.consultationCTA,
                    analyticsId: settings.analyticsId,
                    socialLinks,
                }
            });

        } catch (error) {
            next(error);
        }
    }
);


app.get(
    '/api/admin/auth/me',
    requireAuth(),

    async (
        req: AuthRequest,
        res,
        next
    ) => {

        try {

            const user =
                await prisma.adminUser.findUnique({
                    where: {
                        id: req.user!.id,
                    },

                    select: {
                        id: true,
                        fullName: true,
                        email: true,
                        role: true,
                        lastLoginAt: true,
                    },
                });


            success(
                res,
                {
                    user,
                }
            );


        } catch (e) {
            next(e);
        }

    }
);
app.get(
    '/api/admin/users',
    requireAuth([AdminRole.super_admin]),

    async (
        _req,
        res,
        next
    ) => {

        try {

            const users =
                await prisma.adminUser.findMany({
                    select: {
                        id: true,
                        fullName: true,
                        email: true,
                        role: true,
                        lastLoginAt: true,
                        createdAt: true,
                    },

                    orderBy: {
                        createdAt: 'desc',
                    },
                });


            success(
                res,
                users
            );


        } catch (e) {
            next(e);
        }

    }
);



app.post(
    '/api/admin/users',
    csrf,
    requireAuth([AdminRole.super_admin]),

    async (
        req: AuthRequest,
        res,
        next
    ) => {

        try {

            const d =
                z.object({
                    fullName: text,
                    email,
                    password:
                        z.string()
                            .min(12)
                            .max(200),

                    role:
                        z.nativeEnum(AdminRole),
                })
                    .parse(req.body);



            const bcrypt =
                await import('bcryptjs');



            const user =
                await prisma.adminUser.create({

                    data: {

                        fullName:
                            d.fullName,

                        email:
                            d.email,

                        passwordHash:
                            await bcrypt.hash(
                                d.password,
                                12
                            ),

                        role:
                            d.role,
                    },


                    select: {
                        id: true,
                        fullName: true,
                        email: true,
                        role: true,
                        createdAt: true,
                    },

                });



            await audit(
                req,
                'admin.created',
                'AdminUser',
                user.id,
                {
                    role: user.role,
                }
            );


            success(
                res,
                user,
                201
            );


        } catch (e) {
            next(e);
        }

    }
);

app.get(
    '/api/admin/blog',
    requireAuth([AdminRole.super_admin, AdminRole.editor]),
    async (_req, res, next) => {
        try {
            const posts = await prisma.blogPost.findMany({
                include: {
                    author: {
                        select: { fullName: true },
                    },
                },
                orderBy: { updatedAt: 'desc' },
            });

            success(res, posts);
        } catch (e) {
            next(e);
        }
    }
);

app.get(
    '/api/admin/blog/:id',
    requireAuth([AdminRole.super_admin, AdminRole.editor]),
    async (req, res, next: NextFunction) => {

        try {

            const post = await prisma.blogPost.findUnique({
                where: {
                    id: String(req.params.id)
                }
            });

            if (!post) {
                return fail(res, 'NOT_FOUND', 'Post not found.', 404);
            }

            return res.json({
                success: true,
                post
            });

        } catch (error) {

            console.error('BLOG FETCH ERROR:', error);
            next(error);

        }

    }
);

app.patch(
    '/api/admin/blog/:id',
    csrf,
    requireAuth([AdminRole.super_admin, AdminRole.editor]),
    async (req, res, next: NextFunction) => {

        try {

            const schema = z.object({
                title: z.string().min(3),
                slug: z.string().min(3),
                excerpt: z.string().min(10),
                content: z.string().min(10),
                category: z.string().min(2).max(100),
                status: z.nativeEnum(ContentStatus),
                tags: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
                coverImageUrl: imageRef.nullable().optional(),
                publishedAt: publishDate,
                seoTitle,
                seoDescription,
            });

            const data = schema.parse(req.body);

            const post = await prisma.blogPost.update({
                where: {
                    id: String(req.params.id)
                },
                data: {
                    title: data.title,
                    slug: data.slug,
                    excerpt: data.excerpt,
                    content: data.content,
                    category: data.category,
                    status: data.status,
                    tags: data.tags,
                    coverImageUrl: data.coverImageUrl,
                    publishedAt: resolvePublishedAt(data.status, data.publishedAt),
                    seoTitle: data.seoTitle,
                    seoDescription: data.seoDescription,
                }
            });

            return res.json({
                success: true,
                post
            });

        } catch (error) {

            console.error('BLOG UPDATE ERROR:', error);
            next(error);

        }

    }
);

app.delete(
    '/api/admin/users/:id',
    csrf,
    requireAuth([AdminRole.super_admin]),

    async (
        req: AuthRequest,
        res,
        next
    ) => {

        try {

            if (
                req.params.id === req.user!.id
            ) {

                return fail(
                    res,
                    'VALIDATION_ERROR',
                    'You cannot remove your own account.',
                    422
                );

            }


            await prisma.adminUser.delete({
                where: {
                    id: String(req.params.id)
                },
            });



            await audit(
                req,
                'admin.deleted',
                'AdminUser',
                String(req.params.id));


            success(
                res,
                {
                    deleted: true,
                }
            );


        } catch (e) {
            next(e);
        }

    }
);



const updateInquiry =
    z.object({

        status:
            z.enum([
                'new',
                'contacted',
                'qualified',
                'proposal_sent',
                'won',
                'lost',
                'archived',
            ])
                .optional(),


        assignedToId:
            z.string()
                .nullable()
                .optional(),


        notes:
            z.string()
                .max(10000)
                .nullable()
                .optional(),

    });



app.get(
    '/api/admin/inquiries',
    requireAuth(),

    async (
        req,
        res,
        next
    ) => {

        try {

            const q =
                typeof req.query.q === 'string'
                    ? req.query.q
                    : '';


            const status =
                typeof req.query.status === 'string'
                    ? req.query.status
                    : undefined;



            const inquiries =
                await prisma.contactInquiry.findMany({

                    where: {

                        ...(status
                            ? {
                                status:
                                    status as never,
                            }
                            : {}),


                        ...(q
                            ? {

                                OR: [

                                    {
                                        name: {
                                            contains: q,
                                        },
                                    },


                                    {
                                        workEmail: {
                                            contains: q,
                                        },
                                    },


                                    {
                                        companyName: {
                                            contains: q,
                                        },
                                    },

                                ],

                            }

                            : {}),

                    },


                    include: {

                        assignedTo: {

                            select: {

                                id: true,
                                fullName: true,
                                email: true,

                            },

                        },

                    },


                    orderBy: {
                        createdAt:
                            'desc',
                    },

                });



            success(
                res,
                inquiries
            );


        } catch (e) {
            next(e);
        }

    }
);



app.patch(
    '/api/admin/inquiries/:id',
    csrf,
    requireAuth([
        AdminRole.super_admin,
        AdminRole.sales,
    ]),

    async (
        req: AuthRequest,
        res,
        next
    ) => {

        try {

            const data =
                updateInquiry.parse(
                    req.body
                );


            const item =
                await prisma.contactInquiry.update({

                    where: {
                        id: String(req.params.id)
                    },

                    data,

                });



            await audit(
                req,
                'inquiry.updated',
                'ContactInquiry',
                item.id,
                data
            );


            success(
                res,
                item
            );


        } catch (e) {
            next(e);
        }

    }
);


app.delete(
    '/api/admin/inquiries/:id',
    csrf,
    requireAuth([
        AdminRole.super_admin,
        AdminRole.sales,
    ]),

    async (
        req: AuthRequest,
        res,
        next
    ) => {

        try {

            await prisma.contactInquiry.delete({
                where: {
                    id: String(req.params.id)
                },
            });


            await audit(
                req,
                'inquiry.deleted',
                'ContactInquiry',
                String(req.params.id)
            );


            success(
                res,
                { deleted: true }
            );


        } catch (e) {
            next(e);
        }

    }
);


const caseStudySchema = z.object({
    title: text,
    slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(140),
    clientName: z.string().trim().max(160).nullable().optional(),
    industry: text,
    // Project-type category, used to drive the filter pills on the public
    // /case-studies/ index. A fixed vocabulary so filtering stays reliable.
    projectType: z.enum(['AI & Automation', 'SaaS Products', 'Operations', 'E-commerce', 'Social Impact', 'Custom Software']).nullable().optional(),
    // Marks a case study for prominent placement — featured items sort first
    // on both the homepage proof section and the case-studies index.
    featured: z.boolean().default(false),
    // One-sentence hero summary. Optional — the hero just omits it when blank.
    summary: z.string().trim().max(240).nullable().optional(),
    challenge: z.string().trim().min(10).max(10000),
    // Why solving this problem mattered. Optional — hides the "Opportunity"
    // section on the public page until filled in.
    opportunity: z.string().trim().max(10000).nullable().optional(),
    solution: z.string().trim().min(10).max(10000),
    outcomes: z.string().trim().min(10).max(10000),
    // Optional structured proof points — only ever set by a human in this
    // form. technologies stays an empty list (hides the "Technology"
    // section on the public page) and impactHeadline stays null (hides the
    // "Impact" highlight) until someone actually fills them in.
    technologies: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
    impactHeadline: z.string().trim().max(160).nullable().optional(),
    // "How it works" workflow steps and "Key features" bullets — both plain
    // ordered lists, hidden on the public page until someone fills them in.
    howItWorks: z.array(z.string().trim().min(1).max(120)).max(10).default([]),
    keyFeatures: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
    // Evidence-framework fields — every one optional, plain text an admin
    // has confirmed is true. processImprovements/beforeState/afterState are
    // bullet lists; scaleMetrics/impactMetrics are "Label: Value" lines
    // rendered as stat cards. All hidden on the public page until filled in.
    processImprovements: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
    beforeState: z.array(z.string().trim().min(1).max(160)).max(10).default([]),
    afterState: z.array(z.string().trim().min(1).max(160)).max(10).default([]),
    scaleMetrics: z.array(z.string().trim().min(1).max(120)).max(10).default([]),
    impactMetrics: z.array(z.string().trim().min(1).max(120)).max(10).default([]),
    // Optional forward-looking note on scalability/roadmap for this project.
    whatsNext: z.string().trim().max(2000).nullable().optional(),
    coverImageUrl: imageRef.nullable().optional(),
    galleryImages: z.array(z.string().url().max(2048)).max(12).default([]),
    status: z.nativeEnum(ContentStatus).default(ContentStatus.draft),
    publishedAt: publishDate,
    seoTitle,
    seoDescription,
});

app.get('/api/admin/case-studies', requireAuth([AdminRole.super_admin, AdminRole.editor]), async (_req, res, next) => {
    try { success(res, await prisma.caseStudy.findMany({ orderBy: { updatedAt: 'desc' } })); } catch (e) { next(e); }
});

app.post('/api/admin/case-studies', csrf, requireAuth([AdminRole.super_admin, AdminRole.editor]), async (req: AuthRequest, res, next) => {
    try {
        const data = caseStudySchema.parse(req.body);
        const item = await prisma.caseStudy.create({ data: { ...data, publishedAt: resolvePublishedAt(data.status, data.publishedAt) } });
        await audit(req, 'case-study.created', 'CaseStudy', item.id, { title: item.title });
        success(res, item, 201);
    } catch (e) { next(e); }
});

app.patch('/api/admin/case-studies/:id', csrf, requireAuth([AdminRole.super_admin, AdminRole.editor]), async (req: AuthRequest, res, next) => {
    try {
        const data = caseStudySchema.parse(req.body);
        const item = await prisma.caseStudy.update({ where: { id: String(req.params.id) }, data: { ...data, publishedAt: resolvePublishedAt(data.status, data.publishedAt) } });
        await audit(req, 'case-study.updated', 'CaseStudy', item.id, { title: item.title });
        success(res, item);
    } catch (e) { next(e); }
});

app.delete('/api/admin/case-studies/:id', csrf, requireAuth([AdminRole.super_admin, AdminRole.editor]), async (req: AuthRequest, res, next) => {
    try {
        await prisma.caseStudy.delete({ where: { id: String(req.params.id) } });
        await audit(req, 'case-study.deleted', 'CaseStudy', String(req.params.id));
        success(res, { deleted: true });
    } catch (e) { next(e); }
});

app.get('/api/admin/subscribers', requireAuth([AdminRole.super_admin]), async (_req, res, next) => {
    try { success(res, await prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: 'desc' } })); } catch (e) { next(e); }
});

app.patch('/api/admin/subscribers/:id', csrf, requireAuth([AdminRole.super_admin]), async (req: AuthRequest, res, next) => {
    try {
        const { status } = z.object({ status: z.nativeEnum(SubscriberStatus) }).parse(req.body);
        const item = await prisma.newsletterSubscriber.update({ where: { id: String(req.params.id) }, data: { status } });
        await audit(req, 'subscriber.updated', 'NewsletterSubscriber', item.id, { status });
        success(res, item);
    } catch (e) { next(e); }
});

app.get('/api/admin/settings', requireAuth([AdminRole.super_admin]), async (_req, res, next) => {
    try { success(res, await prisma.siteSettings.findUnique({ where: { id: 1 } })); } catch (e) { next(e); }
});

app.post('/api/admin/media', csrf, requireAuth([AdminRole.super_admin, AdminRole.editor]), async (req: AuthRequest, res, next) => {
    try {
        const { filename, dataUrl } = z.object({ filename: z.string().min(1).max(120), dataUrl: z.string().max(7_000_000) }).parse(req.body);
        const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
        if (!match) return fail(res, 'VALIDATION_ERROR', 'Upload a PNG, JPEG, WebP, or GIF image.', 422);
        const bytes = Buffer.from(match[2], 'base64');
        if (bytes.length > Number(process.env.MEDIA_MAX_BYTES || 5_242_880)) return fail(res, 'VALIDATION_ERROR', 'The image is too large (maximum 5 MB).', 422);
        const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[match[1]];
        const storedName = `${crypto.randomUUID()}.${extension}`;
        const uploadDir = mediaUploadDir;
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, storedName), bytes, { flag: 'wx' });
        const url = `/uploads/${storedName}`;
        await audit(req, 'media.uploaded', 'Media', storedName, { filename });
        success(res, { url, filename: storedName }, 201);
    } catch (e) { next(e); }
});

// Empty string means "not set yet" (cleared in the admin form), so it is
// accepted alongside a real absolute URL rather than rejected.
const socialLinkUrl = z.union([z.string().trim().url().max(300), z.literal('')]).optional();

app.patch('/api/admin/settings', csrf, requireAuth([AdminRole.super_admin]), async (req: AuthRequest, res, next) => {
    try {
        const data = z.object({
            companyName: text, primaryEmail: email, phoneNumber: z.string().trim().max(80).nullable().optional(),
            address: z.string().trim().max(500).nullable().optional(), consultationCTA: z.string().trim().max(160).nullable().optional(),
            analyticsId: z.string().trim().max(120).nullable().optional(), notificationEmails: z.array(email).max(12),
            socialLinks: z.object({
                linkedin: socialLinkUrl,
                x: socialLinkUrl,
                linkedinCofounder: socialLinkUrl,
                portfolioCofounder: socialLinkUrl,
                instagram: socialLinkUrl,
                facebook: socialLinkUrl,
                tiktok: socialLinkUrl,
                youtube: socialLinkUrl,
                // Live/demo links for products shown on the Products page and the
                // AI Lab section — each stays hidden on the site until set here.
                maflowUrl: socialLinkUrl,
                hercommerceUrl: socialLinkUrl,
                salesEngineUrl: socialLinkUrl,
                erpUrl: socialLinkUrl,
            }).optional(),
        }).parse(req.body);
        const item = await prisma.siteSettings.update({ where: { id: 1 }, data });
        await audit(req, 'settings.updated', 'SiteSettings', '1');
        success(res, item);
    } catch (e) { next(e); }
});



app.get(
    '/api/admin/dashboard',
    requireAuth(),

    async (
        _req,
        res,
        next
    ) => {

        try {

            const [
                leadTotal,
                breakdown,
                recentLeads,
                newsletterGrowth,

            ] =
                await Promise.all([

                    prisma.contactInquiry.count(),


                    prisma.contactInquiry.groupBy({

                        by: [
                            'status',
                        ],

                        _count: true,

                    }),


                    prisma.contactInquiry.findMany({

                        take: 8,

                        orderBy: {
                            createdAt:
                                'desc',
                        },

                        select: {

                            id: true,
                            name: true,
                            companyName: true,
                            status: true,
                            createdAt: true,

                        },

                    }),



                    prisma.newsletterSubscriber.count({

                        where: {

                            status:
                                'active',

                            createdAt: {

                                gte:
                                    new Date(
                                        Date.now()
                                        -
                                        30 *
                                        864e5
                                    ),

                            },

                        },

                    }),

                ]);



            success(
                res,
                {

                    leadTotal,

                    statusBreakdown:
                        breakdown,

                    recentLeads,

                    newsletterGrowth,

                    conversionFunnel:
                        breakdown,

                }
            );


        } catch (e) {
            next(e);
        }

    }
);

app.get('/sitemap.xml', async (_req, res, next) => {
    try {
        const [posts, caseStudies] = await Promise.all([
            prisma.blogPost.findMany({ where: { status: ContentStatus.published }, select: { slug: true, updatedAt: true }, orderBy: { publishedAt: 'desc' } }),
            prisma.caseStudy.findMany({ where: { status: ContentStatus.published }, select: { slug: true, updatedAt: true }, orderBy: { publishedAt: 'desc' } }),
        ]);
        const entries: { loc: string; lastmod?: Date }[] = [
            ...sitemapPages.map((page) => ({ loc: page })),
            ...posts.map((post) => ({ loc: `/article/?slug=${encodeURIComponent(post.slug)}`, lastmod: post.updatedAt })),
            ...caseStudies.map((item) => ({ loc: `/case-study/?slug=${encodeURIComponent(item.slug)}`, lastmod: item.updatedAt })),
        ];
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(({ loc, lastmod }) => `  <url><loc>${escapeXml(publicSiteUrl + loc)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
        res.type('application/xml').send(xml);
    } catch (e) { next(e); }
});



app.use(
    '/api',
    (_req, res) =>
        fail(
            res,
            'NOT_FOUND',
            'Endpoint not found.',
            404
        )
);



const __dirname =
    path.dirname(
        fileURLToPath(import.meta.url)
    );


const mediaUploadDir = process.env.MEDIA_UPLOAD_DIR
    ? path.resolve(process.env.MEDIA_UPLOAD_DIR)
    : path.join(__dirname, '../public/uploads');

const publicRoot = [
    path.resolve(__dirname, '../public'),
    path.resolve(__dirname, '../../public'),
].find(existsSync);

if (!publicRoot) {
    throw new Error('The public site directory could not be found.');
}



// Uploaded images live outside the deployed code when MEDIA_UPLOAD_DIR is
// set (Hostinger replaces the app folder on every deploy), so they survive
// redeploys. Without it they stay in public/uploads as before.
app.use('/uploads', express.static(mediaUploadDir));

// ---- Public pages and SEO -------------------------------------------------
// Every HTML page goes through here so it gets a canonical URL, and article /
// case-study pages get their real title, description and structured data in
// the HTML itself (search engines and link previews don't wait for site.js).
// Unknown URLs get a real 404 instead of a copy of the homepage.

type PageMeta = { canonical: string; title?: string; description?: string; image?: string; jsonLd?: object };

const absoluteUrl = (value?: string | null) => {
    if (!value) return undefined;
    if (/^https?:\/\//i.test(value)) return value;
    return publicSiteUrl + (value.startsWith('/') ? value : `/${value}`);
};

const clip = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);

const applyPageMeta = (html: string, meta: PageMeta) => {
    let out = html;
    const setTag = (pattern: RegExp, tag: string) => {
        out = pattern.test(out) ? out.replace(pattern, () => tag) : out.replace('</head>', () => `    ${tag}\n</head>`);
    };
    if (meta.title) {
        const title = escapeHtml(meta.title);
        out = out.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`);
        setTag(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}">`);
        setTag(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${title}">`);
    }
    if (meta.description) {
        const description = escapeHtml(clip(meta.description, 300));
        setTag(/<meta name="description"[^>]*>/, `<meta name="description" content="${description}">`);
        setTag(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${description}">`);
        setTag(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${description}">`);
    }
    if (meta.image) {
        const image = escapeHtml(meta.image);
        setTag(/<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${image}">`);
        setTag(/<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${image}">`);
    }
    const canonical = escapeHtml(meta.canonical);
    setTag(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${canonical}">`);
    setTag(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${canonical}">`);
    if (meta.jsonLd) {
        const json = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c');
        out = out.replace('</head>', () => `    <script type="application/ld+json">${json}</script>\n</head>`);
    }
    return out;
};

const sendNotFound = async (res: Response) => {
    res.status(404).setHeader('X-Robots-Tag', 'noindex');
    const page = path.join(publicRoot, '404.html');
    if (existsSync(page)) return res.type('html').send(await readFile(page, 'utf8'));
    return res.type('text').send('Page not found.');
};

const publisher = { '@type': 'Organization', name: 'Imadi Technologies', url: publicSiteUrl, logo: `${publicSiteUrl}/assets/imadi-technologies-logo.png` };

const contentMeta = async (pagePath: string, slug: string): Promise<PageMeta | null> => {
    const canonical = `${publicSiteUrl}${pagePath}?slug=${encodeURIComponent(slug)}`;
    if (pagePath === '/article/') {
        const post = await prisma.blogPost.findFirst({
            where: { slug, status: ContentStatus.published },
            select: { title: true, excerpt: true, seoTitle: true, seoDescription: true, coverImageUrl: true, publishedAt: true, updatedAt: true, category: true },
        });
        if (!post) return null;
        const image = absoluteUrl(post.coverImageUrl);
        const description = post.seoDescription || post.excerpt;
        return {
            canonical,
            title: `${post.seoTitle || post.title} | Imadi Technologies`,
            description,
            image,
            jsonLd: {
                '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title,
                description, mainEntityOfPage: canonical, url: canonical,
                ...(image ? { image } : {}),
                ...(post.publishedAt ? { datePublished: post.publishedAt.toISOString() } : {}),
                dateModified: post.updatedAt.toISOString(), articleSection: post.category,
                author: publisher,
                publisher,
            },
        };
    }
    const item = await prisma.caseStudy.findFirst({
        where: { slug, status: ContentStatus.published },
        select: { title: true, summary: true, challenge: true, seoTitle: true, seoDescription: true, coverImageUrl: true, publishedAt: true, updatedAt: true },
    });
    if (!item) return null;
    const description = item.seoDescription || item.summary || item.challenge;
    const image = absoluteUrl(item.coverImageUrl);
    return {
        canonical,
        title: `${item.seoTitle || item.title} | Case study | Imadi Technologies`,
        description,
        image,
        jsonLd: {
            '@context': 'https://schema.org', '@type': 'Article', headline: item.title, description,
            mainEntityOfPage: canonical, url: canonical, ...(image ? { image } : {}),
            ...(item.publishedAt ? { datePublished: item.publishedAt.toISOString() } : {}),
            dateModified: item.updatedAt.toISOString(), author: publisher, publisher,
        },
    };
};

app.use(async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const pagePath = req.path === '/index.html' ? '/' : req.path;
    if (pagePath === '/admin' || pagePath.startsWith('/admin/')) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        return next();
    }
    if (path.extname(pagePath)) return next();
    try {
        let decoded: string;
        try { decoded = decodeURIComponent(pagePath); } catch { return sendNotFound(res); }
        const dir = path.resolve(publicRoot, `.${decoded}`);
        const inside = dir === publicRoot || dir.startsWith(publicRoot + path.sep);
        const file = path.join(dir, 'index.html');
        if (!inside || !existsSync(file)) return sendNotFound(res);
        if (!pagePath.endsWith('/')) {
            return res.redirect(301, `${pagePath}/${req.originalUrl.slice(req.path.length)}`);
        }
        let meta: PageMeta | null = { canonical: publicSiteUrl + pagePath };
        if (pagePath === '/article/' || pagePath === '/case-study/') {
            const slug = typeof req.query.slug === 'string' ? req.query.slug.trim() : '';
            meta = slug ? await contentMeta(pagePath, slug) : null;
            if (!meta) return sendNotFound(res);
        }
        res.type('html').send(applyPageMeta(await readFile(file, 'utf8'), meta));
    } catch (e) { next(e); }
});

app.use(
    express.static(
        publicRoot
    )
);

app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    sendNotFound(res).catch(next);
});



app.use(
    (
        err: unknown,
        _req: Request,
        res: Response,
        _next: NextFunction
    ) => {


        if (
            err instanceof ZodError
        ) {

            const details = err.issues
                .map((issue) => {
                    const field = issue.path.join('.') || '(root)';
                    return `${field}: ${issue.message}`;
                })
                .join('; ');

            return fail(
                res,
                'VALIDATION_ERROR',
                `Invalid request — ${details}`,
                422
            );

        }



        if (
            (err as any)?.code === 'P2002'
        ) {

            return fail(
                res,
                'CONFLICT',
                'A record with that value already exists.',
                409
            );

        }



        if (
            (err as any)?.code === 'P2025'
        ) {

            return fail(
                res,
                'NOT_FOUND',
                'Record not found.',
                404
            );

        }



        console.error(err);



        return fail(
            res,
            'INTERNAL_ERROR',
            'An unexpected error occurred.',
            500
        );

    }
);
