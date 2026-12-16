// Server-side HTML for content that used to exist only after site.js ran.
// Most AI crawlers don't run JavaScript, so without this they saw "Loading…".
// Everything here is a pure string function; app.ts supplies the data.
import { services, serviceBySlug, type Service } from './services.js';

export const escapeHtml = (value: string) => value
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trim()}…` : text);

const formatDate = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const timeTag = (date: Date) => `<time datetime="${date.toISOString().slice(0, 10)}">${formatDate(date)}</time>`;

/** Removes citation markers that chat tools leave behind in pasted text. */
export const stripCitations = (text: string) => text
    .replace(/[ \t]?[^\n]*/g, '')
    .replace(/[ \t]?[-]*cite[-]*(?:turn\d+[a-z]+\d+[-]*)+/g, '')
    .replace(/[-]/g, '');

const inline = (text: string) => escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\*\*/g, ''); // bold left open across lines

// Posts are typed as plain text, so headings are just short title-case lines.
const looksLikeHeading = (line: string) => {
    if (line.length > 80 || /[.,;:!"”]$/.test(line) || /[→+=]/.test(line) || !/^[A-Z“"]/.test(line)) return false;
    const words = line.split(/\s+/);
    if (words.length < 2) return false;
    const significant = words.filter((word) => word.replace(/[^A-Za-z]/g, '').length >= 4);
    return significant.length > 0 && significant.every((word) => /^[^A-Za-z]*[A-Z]/.test(word));
};

export const renderArticleBody = (raw: string) => {
    const text = stripCitations(raw);
    if (/<(p|h[1-6]|ul|ol|li|blockquote|div|img|table)[\s>]/i.test(text)) return text;
    const out: string[] = [];
    let items: string[] = [];
    let marked = false;
    const flush = () => {
        // One unmarked lowercase line is a sentence fragment, not a list.
        if (items.length === 1 && !marked) out.push(`<p>${inline(items[0])}</p>`);
        else if (items.length) out.push(`<ul>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`);
        items = [];
        marked = false;
    };
    for (const line of text.split(/\n+/).map((value) => value.trim()).filter(Boolean)) {
        const bullet = line.match(/^[-•*]\s+(.+)$/);
        if (bullet) { items.push(bullet[1]); marked = true; continue; }
        if (/^[a-z]/.test(line) && line.length <= 120) { items.push(line); continue; }
        flush();
        const heading = line.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
            const level = heading[1].length <= 2 ? 2 : 3;
            out.push(`<h${level}>${inline(heading[2].replace(/\*\*/g, ''))}</h${level}>`);
        } else if (looksLikeHeading(line)) out.push(`<h2>${inline(line)}</h2>`);
        else if (!/^([-*_])\1{2,}$/.test(line)) out.push(`<p>${inline(line)}</p>`);
    }
    flush();
    return out.join('\n');
};

/** Replaces the page's <main>. A function replacer keeps "$" in content literal. */
export const replaceMain = (html: string, main: string) => html.replace(/<main>[\s\S]*<\/main>/, () => `<main>${main}</main>`);

/** Replaces the contents of the (childless or text-only) element with this id. */
export const fillElement = (html: string, id: string, inner: string) => html.replace(
    new RegExp(`(<(\\w+)[^>]*\\bid="${id}"[^>]*>)[\\s\\S]*?(</\\2>)`),
    (_match, open: string, _tag: string, close: string) => `${open}${inner}${close}`,
);

export const breadcrumbs = (site: string, trail: { name: string; path: string }[]) => ({
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...trail].map((item, index) => ({
        '@type': 'ListItem', position: index + 1, name: item.name, item: site + item.path,
    })),
});

const crumbNav = (trail: { name: string; path?: string }[]) => `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a>${trail
    .map((item) => ` <span aria-hidden="true">/</span> ${item.path ? `<a href="${item.path}">${escapeHtml(item.name)}</a>` : `<span aria-current="page">${escapeHtml(item.name)}</span>`}`).join('')}</nav>`;

const serviceCard = (service: Service) => `<a class="card" href="/solutions/${service.slug}/"><h3>${escapeHtml(service.name)}</h3><p>${escapeHtml(service.summary)}</p><span class="arrow">${escapeHtml(service.name)} →</span></a>`;

export const serviceGrid = () => `<div class="grid three">${services.map(serviceCard).join('')}</div>`;

const relatedServices = (slugs: string[]) => `<section class="section"><div class="wrap"><div class="section-head"><h2>Related services</h2></div><div class="grid three">${slugs
    .map((slug) => serviceBySlug.get(slug)).filter((item): item is Service => Boolean(item)).map(serviceCard).join('')}</div></div></section>`;

const contactCta = (heading: string, text: string) => `<section class="section"><div class="wrap feature"><h3>${escapeHtml(heading)}</h3><p>${escapeHtml(text)}</p><p style="margin-top:20px"><a class="btn primary" href="/contact/">Talk to our team</a></p></div></section>`;

// ---- Service pages --------------------------------------------------------

export const renderServicePage = (service: Service) => `
<section class="wrap page-hero service-hero">${crumbNav([{ name: 'Solutions', path: '/solutions/' }, { name: service.name }])}
<h1>${escapeHtml(service.h1)}</h1><p>${escapeHtml(service.answer)}</p>
<p style="margin-top:28px"><a class="btn primary" href="/contact/">Discuss your project</a></p></section>
<section class="section"><div class="wrap"><div class="section-head"><h2>What we build</h2></div>
<div class="grid three">${service.deliverables.map((item) => `<article class="card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('')}</div></div></section>
<section class="section"><div class="wrap service-prose"><h2>${escapeHtml(service.fitTitle)}</h2>
<ul>${service.goodFit.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul><p>${escapeHtml(service.notFit)}</p></div></section>
<section class="section"><div class="wrap"><div class="section-head"><h2>Work you can check</h2></div>
<div class="grid ${service.proof.length === 3 ? 'three' : 'two'}">${service.proof.map((item) => `<a class="card" href="${escapeHtml(item.href)}"><p>${escapeHtml(item.text)}</p><span class="arrow">${escapeHtml(item.label)} →</span></a>`).join('')}</div></div></section>
<section class="section"><div class="wrap service-prose"><h2>How a project runs</h2>
<ol><li><strong>Understand.</strong> We learn how your business works today and where the friction is.</li><li><strong>Identify.</strong> We agree where automation, AI or better software would create real value.</li><li><strong>Build.</strong> We deliver in stages you can see and try, not one big reveal at the end.</li><li><strong>Improve.</strong> We measure, refine and extend the system as your business changes.</li></ol>
<p><a href="/process/">See our full process →</a></p></div></section>
<section class="section"><div class="wrap service-prose"><h2>Common questions</h2>${service.faqs.map((item) => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`).join('')}</div></section>
${relatedServices(service.related)}${contactCta('Tell us what you are trying to fix.', 'You do not need a finished brief. Describe how the work is done today and we will suggest a practical next step.')}`;

export const serviceJsonLd = (service: Service, site: string) => {
    const url = `${site}/solutions/${service.slug}/`;
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Service', '@id': `${url}#service`, name: service.name, serviceType: service.name, description: service.description, url,
                provider: { '@type': 'Organization', '@id': `${site}/#organization`, name: 'Imadi Technologies', url: `${site}/` },
                areaServed: { '@type': 'Country', name: 'Pakistan' },
            },
            { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: service.faqs.map((item) => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })) },
            breadcrumbs(site, [{ name: 'Solutions', path: '/solutions/' }, { name: service.name, path: `/solutions/${service.slug}/` }]),
        ],
    };
};

// ---- Articles and case studies --------------------------------------------

export type PostSummary = { slug: string; title: string; excerpt: string | null; category: string | null; publishedAt: Date | null };
export type CaseSummary = { slug: string; title: string; industry: string; featured: boolean; challenge: string; solution: string; outcomes: string; impactHeadline: string | null; technologies: unknown };

const articleUrl = (slug: string) => `/article/?slug=${encodeURIComponent(slug)}`;
const caseUrl = (slug: string) => `/case-study/?slug=${encodeURIComponent(slug)}`;
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim() !== '') : []);

// Same markup as the cards site.js draws, which replaces these once it loads.
export const postCards = (posts: PostSummary[]) => posts.map((post) => `<article class="card article"><div class="meta">${escapeHtml(post.category || 'Technology')}${post.publishedAt ? ` · ${timeTag(post.publishedAt)}` : ''}</div><h2>${escapeHtml(post.title)}</h2><p>${escapeHtml(post.excerpt || '')}</p><a class="arrow" href="${articleUrl(post.slug)}">Read article →</a></article>`).join('');

export const caseCards = (items: CaseSummary[], heading: 'h2' | 'h3' = 'h2') => items.map((item) => {
    const field = (label: string, text: string) => (text ? `<p class="proof-label">${label}</p><p>${escapeHtml(truncate(text, 150))}</p>` : '');
    const tech = strings(item.technologies);
    return `<article class="card proof-card"><div class="meta">${escapeHtml(item.industry)}${item.featured ? ' · Featured' : ''}</div><${heading}>${escapeHtml(item.title)}</${heading}>${field('The challenge', item.challenge)}${field('What we built', item.solution)}${tech.length ? `<p class="proof-label">Technology</p><div class="tech-list">${tech.map((name) => `<span class="tech-chip">${escapeHtml(name)}</span>`).join('')}</div>` : ''}${field('Outcome', item.impactHeadline || item.outcomes)}<a class="arrow" href="${caseUrl(item.slug)}">Read case study →</a></article>`;
}).join('');

const servicesForText = (text: string) => {
    const picks: string[] = [];
    const add = (pattern: RegExp, slug: string) => { if (pattern.test(text)) picks.push(slug); };
    add(/whatsapp/i, 'whatsapp-automation');
    add(/unstructured|document|pdf|ocr/i, 'document-processing');
    add(/saas|multi-tenant/i, 'saas-development');
    add(/erp|invoice|quotation|business management/i, 'erp-software');
    add(/security|permission/i, 'cybersecurity');
    return [...new Set([...picks, 'ai-agents', 'workflow-automation', 'custom-software'])].slice(0, 3);
};

// These two pages deliberately have no #article-title / #case-title element:
// that is how the older client-side loaders in site.js know to do nothing.
export const renderArticle = (post: PostSummary & { content: string; coverImageUrl: string | null }, more: PostSummary[]) => `
<section class="wrap page-hero article-hero">${crumbNav([{ name: 'Insights', path: '/insights/' }, { name: post.title }])}
<div class="eyebrow">${escapeHtml(post.category || 'Insights')}</div><h1>${escapeHtml(post.title)}</h1><p>${escapeHtml(post.excerpt || '')}</p>
<div class="meta">By <a href="/about/">Imadi Technologies</a>${post.publishedAt ? ` · ${timeTag(post.publishedAt)}` : ''}</div>
${post.coverImageUrl ? `<img class="article-cover" src="${escapeHtml(post.coverImageUrl)}" alt="${escapeHtml(post.title)}">` : ''}</section>
<section class="section"><div class="wrap"><article class="card article-content"><div id="article-body">${renderArticleBody(post.content)}</div></article></div></section>
${relatedServices(servicesForText(`${post.title} ${post.excerpt || ''}`))}
${more.length ? `<section class="section"><div class="wrap"><div class="section-head"><h2>More insights</h2></div><div class="grid three">${postCards(more)}</div></div></section>` : ''}`;

type CaseDetail = CaseSummary & {
    clientName: string | null; projectType: string | null; summary: string | null; opportunity: string | null; whatsNext: string | null; coverImageUrl: string | null;
    howItWorks: unknown; keyFeatures: unknown; processImprovements: unknown; beforeState: unknown; afterState: unknown; scaleMetrics: unknown; impactMetrics: unknown; galleryImages: unknown;
};

export const renderCaseStudy = (item: CaseDetail) => {
    const paragraphs = (text: string | null) => (text ? text.split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => `<p>${escapeHtml(line)}</p>`).join('') : '');
    const list = (value: unknown, cls = 'feature-list') => { const rows = strings(value); return rows.length ? `<ul class="${cls}">${rows.map((row) => `<li>${escapeHtml(row)}</li>`).join('')}</ul>` : ''; };
    const stats = (value: unknown) => {
        const rows = strings(value);
        return rows.length ? `<div class="stat-grid">${rows.map((row) => {
            const at = row.indexOf(':');
            const [label, figure] = at > -1 ? [row.slice(0, at).trim(), row.slice(at + 1).trim()] : ['', row];
            return `<div class="stat-card"><span class="stat-value">${escapeHtml(figure)}</span><span class="stat-label">${escapeHtml(label)}</span></div>`;
        }).join('')}</div>` : '';
    };
    const steps = strings(item.howItWorks);
    const tech = strings(item.technologies);
    const before = list(item.beforeState, 'before-after-list');
    const after = list(item.afterState, 'before-after-list');
    const gallery = strings(item.galleryImages);
    // Empty sections are left out rather than shown as "to be confirmed".
    const sections: [string, string][] = [
        ['The challenge', paragraphs(item.challenge)],
        ['Opportunity', paragraphs(item.opportunity)],
        ['The solution', paragraphs(item.solution)],
        ['How it works', steps.length ? `<div class="workflow-steps">${steps.map((step) => `<span class="workflow-step">${escapeHtml(step)}</span>`).join('')}</div>` : ''],
        ['Workflow improvements', list(item.processImprovements)],
        ['Technology', tech.length ? `<div class="tech-list">${tech.map((name) => `<span class="tech-chip">${escapeHtml(name)}</span>`).join('')}</div>` : ''],
        ['Key features', list(item.keyFeatures)],
        ['Project scale', stats(item.scaleMetrics)],
        ['Before and after', before || after ? `<div class="before-after-grid"><div class="before-after-col is-before"><h4>Before</h4>${before}</div><div class="before-after-col is-after"><h4>After</h4>${after}</div></div>` : ''],
        ['Impact and outcomes', `${stats(item.impactMetrics)}${item.impactHeadline ? `<p class="impact-highlight">${escapeHtml(item.impactHeadline)}</p>` : ''}${paragraphs(item.outcomes)}`],
        ['Future potential', paragraphs(item.whatsNext)],
    ];
    return `
<section class="wrap page-hero case-study-hero${item.coverImageUrl ? ' has-cover' : ''}"><div>${crumbNav([{ name: 'Case studies', path: '/case-studies/' }, { name: item.title }])}
<div class="eyebrow">${escapeHtml(item.industry)}</div><h1>${escapeHtml(item.title)}</h1>${item.clientName ? `<p>Client: ${escapeHtml(item.clientName)}</p>` : ''}${item.projectType ? `<p>Project type: ${escapeHtml(item.projectType)}</p>` : ''}${paragraphs(item.summary)}</div>
${item.coverImageUrl ? `<img src="${escapeHtml(item.coverImageUrl)}" alt="${escapeHtml(item.title)}">` : ''}</section>
<section class="section"><div class="wrap card article-content case-body">${sections.filter(([, body]) => body).map(([heading, body], index) => `<section class="case-section"><h2>${String(index + 1).padStart(2, '0')}. ${heading}</h2>${body}</section>`).join('')}</div>
${gallery.length ? `<div class="wrap case-gallery-grid">${gallery.map((url) => `<img src="${escapeHtml(url)}" alt="${escapeHtml(item.title)}" loading="lazy">`).join('')}</div>` : ''}</section>
${relatedServices(servicesForText(`${item.title} ${item.industry} ${item.challenge}`))}${contactCta('Have a similar challenge?', 'Let’s explore what we can build.')}`;
};

// ---- Organization data and llms.txt ---------------------------------------

type OrgSettings = { primaryEmail?: string | null; phoneNumber?: string | null; address?: string | null; links: Record<string, string> };

export const organizationJsonLd = (site: string, settings: OrgSettings) => {
    const { links } = settings;
    const phone = settings.phoneNumber?.replace(/[^\d+]/g, '').replace(/^0(?=3\d{9}$)/, '+92');
    const founderLinks = [links.linkedinCofounder, links.portfolioCofounder].filter(Boolean);
    const sameAs = [links.linkedin, links.x, links.instagram, links.facebook, links.tiktok, links.youtube].filter(Boolean);
    const inKarachi = settings.address?.match(/^(.*?),?\s*Karachi\b/i);
    return {
        '@context': 'https://schema.org',
        '@type': 'ProfessionalService',
        '@id': `${site}/#organization`,
        name: 'Imadi Technologies',
        url: `${site}/`,
        logo: `${site}/assets/imadi-technologies-logo.png`,
        image: `${site}/assets/og-image.png`,
        description: 'Imadi Technologies is a software company in Karachi, Pakistan that builds AI agents, WhatsApp automation, document processing, ERP and custom business software.',
        founder: { '@type': 'Person', name: 'Burhanuddin Patanwala', jobTitle: 'Founder', ...(founderLinks.length ? { sameAs: founderLinks } : {}) },
        ...(settings.primaryEmail ? { email: settings.primaryEmail } : {}),
        ...(phone ? { telephone: phone } : {}),
        ...(settings.address ? { address: inKarachi
            ? { '@type': 'PostalAddress', streetAddress: inKarachi[1], addressLocality: 'Karachi', addressCountry: 'PK' }
            : settings.address } : {}),
        ...(sameAs.length ? { sameAs } : {}),
        areaServed: { '@type': 'Country', name: 'Pakistan' },
        knowsAbout: services.map((service) => service.name),
        hasOfferCatalog: {
            '@type': 'OfferCatalog', name: 'Services',
            itemListElement: services.map((service) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: service.name, url: `${site}/solutions/${service.slug}/` } })),
        },
    };
};

export const renderLlmsTxt = (site: string, posts: Pick<PostSummary, 'slug' | 'title' | 'excerpt'>[], cases: { slug: string; title: string; seoDescription: string | null; challenge: string }[]) => {
    const line = (title: string, path: string, text: string) => `- [${title}](${site}${path}): ${text.replace(/\s+/g, ' ').trim()}`;
    return `# Imadi Technologies

> Imadi Technologies is a software company in Karachi, Pakistan, founded by Burhanuddin Patanwala. It builds AI agents, WhatsApp automation, AI document processing, workflow automation, ERP and custom software for growing businesses, and runs its own products, including Maflow, a business management platform.

## Services

${services.map((service) => line(service.name, `/solutions/${service.slug}/`, service.description)).join('\n')}

## Products

${line('Maflow', '/products/', 'Business management SaaS for quotations, delivery challans, invoices, sales tax invoices, purchases, payments, expenses and a running ledger. Supports NTN/STRN fields, PKR, and English, Roman Urdu and Urdu.')}
${line('HerCommerce', '/products/#hercommerce', 'Mobile-first platform that lets women entrepreneurs run an online store with orders over WhatsApp.')}
${line('Imadi AI Sales Engine', '/products/#ai-sales-engine', 'AI-assisted lead discovery and outreach where a person approves every message.')}
${line('Imadi Logistics ERP', '/products/#imadi-logistics-erp', 'Custom logistics and financial ERP built for Imadi Logistics and Fulfillment.')}

## Case studies

${cases.map((item) => line(item.title, caseUrl(item.slug), item.seoDescription || truncate(item.challenge, 200))).join('\n')}

## Guides and articles

${line('Build vs. buy', '/build-vs-buy/', 'A practical framework for deciding when to buy software and when to build it.')}
${posts.map((post) => line(post.title, articleUrl(post.slug), post.excerpt || '')).join('\n')}

## Company

${line('About', '/about/', 'Who Imadi Technologies is and why it was founded.')}
${line('Process', '/process/', 'The four stages of a project: Understand, Identify, Build, Improve.')}
${line('How we build', '/how-we-build/', 'Engineering principles for software and AI systems.')}
${line('FAQ', '/faq/', 'Answers about working with us, automation, WhatsApp, AI agents and business software.')}
${line('ROI calculator', '/roi-calculator/', 'Estimate what a repetitive task costs and what automating it could save.')}
${line('AI opportunity assessment', '/assessment/', 'Six questions that suggest where AI could help a business.')}
${line('Contact', '/contact/', 'Contact details and enquiry form.')}
`;
};
