// Content for the service pages at /solutions/<slug>/.
// Only claim what the site already documents: real case studies, live products,
// and the working practices described on /process/ and /how-we-build/. Never add
// prices, client counts, percentages or testimonials here unless they are real.

export type Service = {
    slug: string;
    name: string;
    title: string;
    description: string;
    h1: string;
    /** Direct, quotable answer to "what is this and who does it". */
    answer: string;
    summary: string;
    deliverables: { title: string; text: string }[];
    fitTitle: string;
    goodFit: string[];
    notFit: string;
    proof: { text: string; href: string; label: string }[];
    faqs: { q: string; a: string }[];
    related: string[];
};

export const services: Service[] = [
    {
        slug: 'ai-agents',
        name: 'AI Agent Development',
        title: 'AI Agent Development Company in Karachi, Pakistan',
        description: 'Custom AI agents that qualify leads, answer customers and complete tasks in your business tools, with permissions, human approval and monitoring built in.',
        h1: 'AI agent development for real business work.',
        answer: 'An AI agent is software that understands a request, decides which steps are needed, and uses your business tools to complete them. Imadi Technologies, based in Karachi, Pakistan, designs and builds custom AI agents for sales, customer support and operations, with clear limits on what each agent may do without a person approving it.',
        summary: 'Agents that understand tasks, use your tools and know when to ask a person.',
        deliverables: [
            { title: 'Sales and lead agents', text: 'Find and qualify leads, draft personalised outreach, and keep follow-ups moving while a person approves what is sent.' },
            { title: 'Customer support agents', text: 'Answer routine questions from your own knowledge, collect the details your team needs, and hand over when a human should step in.' },
            { title: 'Operations agents', text: 'Read requests, check records across your systems, prepare the next action and route exceptions to the right person.' },
            { title: 'Permissions and approval', text: 'Each agent gets only the access it needs. Low-risk steps can run automatically; high-impact ones wait for approval.' },
            { title: 'Monitoring', text: 'Logs of what the agent attempted, which tools it used and what it decided, so its behaviour can be reviewed and improved.' },
            { title: 'Integration', text: 'Connections to the CRM, messaging, database or internal system where the work already happens.' },
        ],
        fitTitle: 'When an AI agent is the right choice',
        goodFit: ['The task needs language or judgement, not just fixed rules', 'It happens often enough that the time adds up', 'The information the agent needs already exists in a system or document', 'You can say clearly what a good result looks like'],
        notFit: 'If every step follows the same fixed rule, ordinary workflow automation is cheaper, faster and easier to test than an agent. We will tell you when that is the case.',
        proof: [
            { text: 'Imadi AI Sales Engine is our own live platform. It discovers leads and drafts outreach, and a person approves every message before it goes out.', href: '/products/#ai-sales-engine', label: 'See the AI Sales Engine' },
            { text: 'We also publish how we think about agent security, permissions and observability.', href: '/insights/', label: 'Read our insights' },
        ],
        faqs: [
            { q: 'What is the difference between an AI agent and a chatbot?', a: 'A chatbot mainly replies to messages. An AI agent can also take action: look up a record, update a system, create a document or start a workflow. Many useful projects combine the two, with a chat interface in front and an agent doing the work behind it.' },
            { q: 'How much does it cost to build an AI agent?', a: 'It depends on how many systems the agent connects to, how much risk its actions carry, and how much testing that requires. A single-purpose agent connected to one tool costs far less than one working across several departments. We scope the work in a discovery phase first, so you see the cost before committing to a build.' },
            { q: 'Can an AI agent work with the software we already use?', a: 'Usually, yes. If your software has an API, an export or a database we can reach safely, an agent can normally work with it. Checking this is one of the first things we do.' },
            { q: 'How do you stop an AI agent from making expensive mistakes?', a: 'We limit its permissions, set rules for when it must stop, and require human approval for high-impact actions such as sending messages, approving payments or changing records. Everything it does is logged.' },
        ],
        related: ['whatsapp-automation', 'workflow-automation', 'document-processing'],
    },
    {
        slug: 'whatsapp-automation',
        name: 'WhatsApp Automation & Chatbots',
        title: 'WhatsApp Chatbot & Automation Development in Pakistan',
        description: 'WhatsApp chatbots and automation on the official WhatsApp Business API: bookings, orders, lead qualification and support, connected to your own systems.',
        h1: 'WhatsApp automation your customers already know how to use.',
        answer: 'WhatsApp automation connects a WhatsApp Business number to software that can reply, collect details, take bookings or orders, and update your systems without manual typing. Imadi Technologies builds WhatsApp chatbots and complete WhatsApp-based platforms in Karachi, Pakistan, using the official WhatsApp Business Cloud API.',
        summary: 'Bookings, orders, support and lead capture on the channel customers already use.',
        deliverables: [
            { title: 'Booking and request flows', text: 'Customers pick a category, choose a time, share a location and receive confirmation without leaving the chat.' },
            { title: 'Order capture', text: 'Orders arrive with the product and customer details already structured, instead of as loose messages someone has to retype.' },
            { title: 'Lead qualification', text: 'The assistant asks the questions your sales team always asks, then passes on a complete enquiry.' },
            { title: 'Customer support', text: 'Routine questions are answered immediately, with handover to your team when a person is needed.' },
            { title: 'Admin dashboard', text: 'A web dashboard where your team sees requests, statuses and reports instead of scrolling through chats.' },
            { title: 'System integration', text: 'Data flows into your database, CRM or Google Sheets so WhatsApp stops being a separate island.' },
        ],
        fitTitle: 'When WhatsApp automation is worth it',
        goodFit: ['Customers already message you on WhatsApp every day', 'Staff answer the same questions or retype the same details', 'Requests get lost in chats or depend on one person’s phone', 'You want customers to self-serve without installing an app'],
        notFit: 'If you receive only a few messages a day, the free WhatsApp Business app with quick replies may be all you need.',
        proof: [
            { text: 'ReNaz is a live waste-collection platform in Karachi that runs on WhatsApp. Customers choose a category, book a timeslot and share their location in chat, and pickups are matched to nearby collectors.', href: '/case-study/?slug=renaz-whatsapp-waste-collection', label: 'Read the ReNaz case study' },
            { text: 'HerCommerce is our live platform that lets women entrepreneurs run an online store whose orders arrive on WhatsApp.', href: '/products/#hercommerce', label: 'See HerCommerce' },
        ],
        faqs: [
            { q: 'Do I need the WhatsApp Business API, or is the WhatsApp Business app enough?', a: 'The app suits a small team replying by hand. You need the API when software should reply automatically, when several systems or staff must share one number, or when messages should create records such as bookings and orders.' },
            { q: 'Can I keep my existing WhatsApp number?', a: 'Often, yes, but a number has to be registered with the WhatsApp Business Platform and that can affect how it is used in the normal app. We check your situation before changing anything so you do not lose access to your chats.' },
            { q: 'Does WhatsApp charge for automated messages?', a: 'Meta charges for some types of business messages, and the rates depend on the message category and the country. These fees are separate from development and are paid to Meta or your provider. We design flows to avoid unnecessary paid messages.' },
            { q: 'Can a WhatsApp bot reply in Urdu or Roman Urdu?', a: 'Yes. Guided flows can be written in any language, and AI-based replies can handle Urdu, Roman Urdu and English. We test with real customer messages, because everyday spelling varies a lot.' },
        ],
        related: ['ai-agents', 'workflow-automation', 'custom-software'],
    },
    {
        slug: 'document-processing',
        name: 'AI Document Processing',
        title: 'AI Document Processing & OCR Automation Services',
        description: 'Turn invoices, forms, PDFs and scans into checked, structured data in your systems. AI document processing and OCR built around your own documents.',
        h1: 'AI document processing that ends manual data entry.',
        answer: 'AI document processing reads invoices, forms, PDFs and scans, extracts the fields you need, checks them against your rules and sends them to your system. Imadi Technologies builds document processing around your own document types, with a review step for anything the system is not sure about.',
        summary: 'Extract, check and file data from invoices, forms, PDFs and scans.',
        deliverables: [
            { title: 'Data extraction', text: 'Pull supplier names, dates, amounts, line items and reference numbers out of documents with different layouts.' },
            { title: 'OCR for scans and photos', text: 'Turn scanned pages and phone photos into text that can be searched and processed.' },
            { title: 'Classification', text: 'Recognise whether a file is an invoice, a purchase order, a contract or something else, and route it correctly.' },
            { title: 'Validation', text: 'Check totals, find duplicates and compare details with your existing records before anything is saved.' },
            { title: 'Human review', text: 'Uncertain fields are flagged for a person to confirm, so errors are caught before they reach your books.' },
            { title: 'Export and integration', text: 'Approved data goes to your accounting system, ERP, database or spreadsheet.' },
        ],
        fitTitle: 'When document automation pays off',
        goodFit: ['People retype information from documents every day', 'The same kinds of document arrive again and again', 'Mistakes in the data cause payment or stock problems', 'Finding an old document takes longer than it should'],
        notFit: 'If you handle only a few documents a month, a good template and a shared folder will serve you better than a custom system.',
        proof: [
            { text: 'Imadi Logistics ERP, which we built for Imadi Logistics and Fulfillment, includes OCR document scanning and duplicate invoice and bill detection.', href: '/products/#imadi-logistics-erp', label: 'See the Logistics ERP' },
            { text: 'Try a simplified extraction demo in your browser. Nothing you paste is sent anywhere.', href: '/ai-demo/', label: 'Open the AI demo' },
        ],
        faqs: [
            { q: 'How accurate is AI document processing?', a: 'It depends on scan quality, layout variety and language, so any figure quoted before seeing your documents is a guess. We test on a sample of your real files and measure accuracy field by field before you rely on it.' },
            { q: 'What types of documents can be processed?', a: 'Invoices, receipts, purchase orders, delivery challans, application forms, contracts and emails are all common. If a person can find the information in the document reliably, it is usually a good candidate.' },
            { q: 'What is the difference between OCR and document intelligence?', a: 'OCR turns an image into text. Document intelligence goes further: it works out what the text means, such as which number is the invoice total, and checks it against your rules.' },
            { q: 'Can it read handwritten documents?', a: 'Clear handwriting can often be read, but results vary much more than with printed text. We recommend testing a sample and keeping a person in the review step.' },
        ],
        related: ['workflow-automation', 'erp-software', 'ai-agents'],
    },
    {
        slug: 'workflow-automation',
        name: 'Business Process Automation',
        title: 'Business Process & Workflow Automation Services',
        description: 'Automate approvals, follow-ups, reports and data entry between your tools. Workflow automation designed around how your business actually works.',
        h1: 'Workflow automation that removes repetitive work.',
        answer: 'Workflow automation uses software to run the repeated steps of a business process, such as approvals, follow-ups, data entry and reports, without someone moving each one along by hand. Imadi Technologies maps how your process works today, removes steps that are not needed, then automates the ones that are.',
        summary: 'Connect people, software and AI so routine steps run on their own.',
        deliverables: [
            { title: 'Approvals', text: 'Requests reach the right person with the right details, with reminders and a record of who decided what.' },
            { title: 'Sales follow-ups', text: 'Enquiries are captured, assigned and followed up on time instead of depending on memory.' },
            { title: 'Data between systems', text: 'Information entered once appears everywhere it is needed, with no copying between spreadsheets.' },
            { title: 'Scheduled reports', text: 'Regular reports are assembled and sent automatically from live data.' },
            { title: 'E-commerce operations', text: 'Product synchronisation, order workflows and stock updates across your channels.' },
            { title: 'AI where it helps', text: 'AI steps for reading messages, sorting requests or summarising, used only where fixed rules are not enough.' },
        ],
        fitTitle: 'Good processes to automate first',
        goodFit: ['It is repeated daily or weekly', 'The steps are mostly the same every time', 'It moves data between two or more tools', 'Delays or mistakes in it cost you money or customers'],
        notFit: 'Automating a broken process only makes the problem happen faster. When the workflow itself is the issue, we fix that first.',
        proof: [
            { text: 'ReNaz automatically matches pickup requests to nearby collectors and keeps rates and the collector registry in sync with Google Sheets.', href: '/case-study/?slug=renaz-whatsapp-waste-collection', label: 'Read the ReNaz case study' },
            { text: 'Estimate what a repeated task costs you today with our free calculator.', href: '/roi-calculator/', label: 'Use the ROI calculator' },
        ],
        faqs: [
            { q: 'Which business processes should I automate first?', a: 'Start with one that happens often, follows clear steps and wastes noticeable time, such as data entry, approvals, follow-ups or recurring reports. A small first project shows the value quickly and carries little risk.' },
            { q: 'Should I use Zapier or Make, or build custom automation?', a: 'Tools like Zapier and Make are a good choice for simple connections between popular apps. Custom automation makes sense when the logic is specific to you, volumes are high, or your systems are not supported. We recommend the simpler option whenever it does the job.' },
            { q: 'Do we have to replace our current software?', a: 'Usually not. Most automation projects connect the tools you already use. We suggest a replacement only when a tool is the actual cause of the problem.' },
            { q: 'Will automation replace our staff?', a: 'The usual aim is to remove copying, chasing and checking so people can spend their time on customers and decisions. We keep people in control of exceptions and important approvals.' },
        ],
        related: ['ai-agents', 'api-data-integration', 'document-processing'],
    },
    {
        slug: 'custom-software',
        name: 'Custom Software Development',
        title: 'Custom Software Development Company in Karachi',
        description: 'Custom web applications, portals and business systems built around how your company works. See live products and real case studies from Karachi, Pakistan.',
        h1: 'Custom software built around how you work.',
        answer: 'Custom software is an application designed for one organisation’s own process instead of a general market. Imadi Technologies is a custom software development company in Karachi, Pakistan that builds web applications, portals, dashboards and internal business systems, from first discovery through to launch and improvement.',
        summary: 'Web applications, portals and internal systems that match your process.',
        deliverables: [
            { title: 'Internal business systems', text: 'One place for the quotations, orders, records and approvals that currently live in spreadsheets.' },
            { title: 'Web applications', text: 'Responsive applications that work on desktop and mobile browsers with nothing to install.' },
            { title: 'Customer and partner portals', text: 'Secure logins where customers, suppliers or partners can help themselves.' },
            { title: 'Dashboards and reporting', text: 'Live figures from your own data, shown to the people who act on them.' },
            { title: 'Modernisation', text: 'Moving an ageing or single-user tool to a secure, maintainable platform without losing what works.' },
            { title: 'Documentation and handover', text: 'Documentation and knowledge transfer are part of the work, so you are not locked in to us.' },
        ],
        fitTitle: 'When to build instead of buy',
        goodFit: ['Your process is part of what makes you competitive', 'Ready-made tools force your team into workarounds', 'You pay for several tools and still join them by hand', 'You need control over your data and how it is used'],
        notFit: 'For standard needs such as email, payroll or basic accounting, a good ready-made product is usually the better buy.',
        proof: [
            { text: 'ALICO Enterprises runs its daily operations on a system we built for its exact workflow, from quotations and delivery challans to payments, ledger and audit logs.', href: '/case-study/?slug=alico-business-suite', label: 'Read the ALICO case study' },
            { text: 'Not sure whether to build at all? Our guide sets out when buying wins.', href: '/build-vs-buy/', label: 'Read the build vs. buy guide' },
        ],
        faqs: [
            { q: 'How much does custom software cost in Pakistan?', a: 'Cost depends on the number of user roles, screens and integrations, how complex the business rules are, and how much existing data must be moved. We begin with a discovery phase that defines the scope, and you get a clear cost for a first version before development starts.' },
            { q: 'How long does it take to build custom software?', a: 'A focused first version takes far less time than a complete system, so we deliver in stages. You use the most valuable part early and decide what comes next from experience. We give a timeline once the scope is clear.' },
            { q: 'What technologies do you use?', a: 'We choose for the project. Our published work includes React, TypeScript, Tailwind CSS, Python with FastAPI, PostgreSQL and Firebase. What matters is that it solves the problem simply and your team can support it.' },
            { q: 'Can you take over or improve existing software?', a: 'Yes. We start by reviewing the code, data and hosting, then tell you plainly whether it is better to improve what you have or rebuild part of it.' },
        ],
        related: ['erp-software', 'saas-development', 'api-data-integration'],
    },
    {
        slug: 'erp-software',
        name: 'ERP & Business Management Software',
        title: 'ERP & Business Management Software in Pakistan',
        description: 'ERP and business management software for growing companies in Pakistan: quotations, challans, sales tax invoices, stock, ledger and reports. Ready-made or custom.',
        h1: 'ERP and business management software for growing companies.',
        answer: 'ERP software brings sales, purchasing, invoicing, payments, stock and accounts into one system, so every department works from the same records. Imadi Technologies offers two routes for businesses in Pakistan: Maflow, our ready-made business management platform, and custom ERP development when your operation needs something specific.',
        summary: 'Maflow for a quick start, or a custom ERP for a specific operation.',
        deliverables: [
            { title: 'Sales documents', text: 'Quotations, delivery challans, invoices, sales tax invoices and commercial bills, created and tracked in one place.' },
            { title: 'Purchasing and suppliers', text: 'Purchase orders, bills and supplier records with clear approval steps.' },
            { title: 'Payments and ledger', text: 'Customer and supplier balances that stay up to date as payments and expenses are recorded.' },
            { title: 'Accounting', text: 'Chart of accounts, journal entries and bank reconciliation in custom ERP builds.' },
            { title: 'Roles and audit trail', text: 'Each person sees what their job needs, and changes are recorded.' },
            { title: 'Local details', text: 'Maflow includes NTN and STRN fields, uses PKR by default and works in English, Roman Urdu or Urdu.' },
        ],
        fitTitle: 'Signs you have outgrown spreadsheets',
        goodFit: ['Different people keep different versions of the same file', 'You cannot say quickly who owes you money', 'Quotations, challans and invoices are typed separately each time', 'Reports take days and are already out of date'],
        notFit: 'If you are just starting out, begin with a ready-made product such as Maflow. A custom ERP is justified only when your process really is different.',
        proof: [
            { text: 'Maflow is live, with a 14-day free trial and no card required.', href: '/products/', label: 'See Maflow' },
            { text: 'Imadi Logistics ERP is a custom system we built covering accounting, invoicing, purchasing, banking, fleet and shipments.', href: '/products/#imadi-logistics-erp', label: 'See the Logistics ERP' },
            { text: 'Maflow grew out of a tool already proven in daily use by a real business.', href: '/case-study/?slug=maflow-saas-platform', label: 'Read the Maflow case study' },
        ],
        faqs: [
            { q: 'What is the best ERP software for a small business in Pakistan?', a: 'The best choice is the one that matches your documents and tax needs and that your staff will actually use. Look for sales tax invoice support, delivery challans, role-based access, a clear ledger and local support. Maflow was built for these needs, and its free trial lets you check the fit with your own data.' },
            { q: 'What is the difference between ready-made and custom ERP?', a: 'Ready-made software starts quickly and costs less, but you adapt to it. Custom ERP takes longer and costs more, but follows your process. Many companies do well starting ready-made and building custom only for the part that is unique.' },
            { q: 'Can we move our data from Excel?', a: 'Yes. Customers, suppliers, products and opening balances can usually be imported after a clean-up. Duplicate and inconsistent records are the main job, so we plan time for it.' },
            { q: 'Can different staff have different access?', a: 'Yes. Maflow supports seven roles: Owner, Admin, Sales, Purchase, Accountant, Warehouse and Viewer. Custom systems can use whatever roles your organisation needs.' },
        ],
        related: ['custom-software', 'document-processing', 'workflow-automation'],
    },
    {
        slug: 'saas-development',
        name: 'SaaS & MVP Development',
        title: 'SaaS & MVP Development Company in Pakistan',
        description: 'SaaS and MVP development from a team that runs its own products: multi-tenant architecture, sign-up, roles, subscriptions and dashboards, delivered in stages.',
        h1: 'SaaS and MVP development from people who ship their own.',
        answer: 'SaaS development means building software that many customers use online, each with their own private account and data. Imadi Technologies builds SaaS products and MVPs for founders and businesses, and runs its own live products, including Maflow, so the advice comes from having done it.',
        summary: 'From first version to multi-tenant platform, built in stages.',
        deliverables: [
            { title: 'MVP definition', text: 'Cutting the idea down to the smallest version that proves whether customers want it.' },
            { title: 'Multi-tenant architecture', text: 'Every customer’s data kept separate from the beginning, which is hard to add later.' },
            { title: 'Accounts and roles', text: 'Sign-up, email verification, password reset, team invitations and role-based access.' },
            { title: 'Subscriptions and trials', text: 'Plans, free trials and an admin area to manage customers.' },
            { title: 'Product design', text: 'Onboarding and screens that people understand without training.' },
            { title: 'Launch and iteration', text: 'Deployment, monitoring and improvements based on what real users do.' },
        ],
        fitTitle: 'Who this is for',
        goodFit: ['You have a tool that works for one company and could serve many', 'You know an industry well and see a problem it keeps having', 'You need a working first version to show customers or partners', 'You have a prototype that is not ready for real users'],
        notFit: 'If you have not yet spoken to potential customers, do that first. It is the cheapest way to improve a product.',
        proof: [
            { text: 'Maflow started as one company’s business tool. We rebuilt it as a multi-tenant SaaS product with onboarding, seven user roles and team invites.', href: '/case-study/?slug=maflow-saas-platform', label: 'Read the Maflow case study' },
            { text: 'HifzAI is our Quran memorisation platform with separate teacher, student, parent and admin portals.', href: '/case-study/?slug=hifzai-quran-memorization', label: 'Read the HifzAI case study' },
        ],
        faqs: [
            { q: 'What is an MVP?', a: 'An MVP, or minimum viable product, is the smallest version of a product that real customers can use to get real value. Its purpose is to learn whether the idea works before you spend the full budget.' },
            { q: 'How much does it cost to build a SaaS product?', a: 'The main factors are the number of user roles, the complexity of the core feature, payments and third-party integrations. Limiting the first version to one core job is the most effective way to control cost. We price the first stage after a discovery phase.' },
            { q: 'What does multi-tenant mean?', a: 'Multi-tenant means many customers share one application while each customer’s data stays private. It keeps running costs low and lets every customer receive updates at once.' },
            { q: 'Who owns the code?', a: 'Ownership is agreed in writing before work starts. Ask any development company this question early, and make sure the answer is in the contract.' },
        ],
        related: ['custom-software', 'erp-software', 'ai-agents'],
    },
    {
        slug: 'api-data-integration',
        name: 'API, Cloud & Data Integration',
        title: 'API Integration, Cloud & Data Engineering Services',
        description: 'Connect your CRM, accounting, e-commerce, WhatsApp and databases. API integration, cloud foundations, data pipelines and reporting you can trust.',
        h1: 'Connect your systems and trust your data.',
        answer: 'API and data integration connects separate systems so information moves between them automatically and reports use one consistent source. Imadi Technologies builds API integrations, data pipelines, cloud foundations and reporting for businesses whose tools do not talk to each other.',
        summary: 'Integrations, data pipelines, cloud hosting and reporting.',
        deliverables: [
            { title: 'API integration', text: 'Reliable connections between your CRM, accounting, e-commerce, messaging and internal systems.' },
            { title: 'Custom APIs', text: 'A secure, documented way for partners, apps or other systems to use your data.' },
            { title: 'Data pipelines', text: 'Data collected, cleaned and combined on a schedule, with checks that catch problems early.' },
            { title: 'Reporting and dashboards', text: 'Figures that agree across departments because they come from the same source.' },
            { title: 'Cloud foundations', text: 'Hosting, backups, access control and environments set up properly from the beginning.' },
            { title: 'Migration', text: 'Moving data from spreadsheets or older systems with checks before and after.' },
        ],
        fitTitle: 'Signs your systems need connecting',
        goodFit: ['Staff export from one tool to import into another', 'Two reports show different numbers for the same thing', 'Stock or order status is wrong on at least one channel', 'Nobody is sure which spreadsheet is current'],
        notFit: 'If both tools already offer a built-in integration that works, use it. A custom integration is for what that cannot do.',
        proof: [
            { text: 'ReNaz connects the WhatsApp Business Cloud API, a PostgreSQL database, an admin dashboard and a live Google Sheets sync.', href: '/case-study/?slug=renaz-whatsapp-waste-collection', label: 'Read the ReNaz case study' },
            { text: 'See the engineering principles we apply to every build.', href: '/how-we-build/', label: 'How we build' },
        ],
        faqs: [
            { q: 'What is API integration?', a: 'An API is a defined way for one program to request data or actions from another. API integration uses it to connect systems, so that a new order in your shop can create an invoice in your accounting software, for example.' },
            { q: 'What if our software has no API?', a: 'There are often other safe options, such as scheduled exports, database access or imports. We look at what is available and explain how reliable each option would be.' },
            { q: 'What happens when a connected system goes down?', a: 'A well-built integration queues the work, retries it and alerts someone if it keeps failing, so records are not silently lost. We design for failure because every external system fails sometimes.' },
            { q: 'Do we need to move to the cloud?', a: 'Not always. Cloud hosting makes backups, remote access and growth easier, but the right choice depends on your data, budget and internet reliability. We advise case by case.' },
        ],
        related: ['workflow-automation', 'custom-software', 'cybersecurity'],
    },
    {
        slug: 'cybersecurity',
        name: 'Security & Access Control',
        title: 'Application Security & Access Control Services',
        description: 'Security reviews, identity and role-based access, audit logs and backup planning for business software, designed in from the start rather than added at the end.',
        h1: 'Security designed into your software.',
        answer: 'Application security means making sure only the right people can see or change your business data, that changes are recorded, and that you can recover when something goes wrong. Imadi Technologies builds these controls into the systems we deliver and reviews existing business software for common weaknesses.',
        summary: 'Security reviews, roles, audit trails and recovery for business software.',
        deliverables: [
            { title: 'Security reviews', text: 'A practical look at how your application handles logins, permissions, data and secrets, with fixes in priority order.' },
            { title: 'Identity and access', text: 'Sign-in, session handling and role-based permissions, so each person has only the access they need.' },
            { title: 'Audit logs', text: 'A record of who changed what and when, useful for both accountability and fault-finding.' },
            { title: 'Data separation', text: 'Keeping each company’s or department’s data isolated inside a shared system.' },
            { title: 'Backup and recovery', text: 'Backups that are taken regularly and, just as important, can be restored safely.' },
            { title: 'AI governance', text: 'Limits, approvals and monitoring for AI systems that can act on your data.' },
        ],
        fitTitle: 'When to look at security',
        goodFit: ['Everyone shares one login or has full access', 'Former staff may still be able to sign in', 'You have never tested restoring a backup', 'You are about to give an AI tool access to business data'],
        notFit: 'We focus on the security of business applications. For formal certification, incident response or round-the-clock monitoring, you need a specialist security firm.',
        proof: [
            { text: 'Imadi Logistics ERP has role-based permissions, full audit logs, and a backup restore that defaults to a scratch database so real data is not overwritten.', href: '/products/#imadi-logistics-erp', label: 'See the Logistics ERP' },
            { text: 'Our article on controlled autonomy explains how to secure AI that can act.', href: '/article/?slug=ai-agent-security-controlled-autonomy', label: 'Read the article' },
        ],
        faqs: [
            { q: 'What is role-based access control?', a: 'Role-based access control gives permissions to roles, such as Sales or Accountant, instead of to individuals. When someone joins or changes job, you change their role and their access follows.' },
            { q: 'What does an application security review cover?', a: 'Typically sign-in and password handling, permissions, exposed data, outdated components, stored secrets, logging and backups. You receive a list of findings in plain language, with the most important first.' },
            { q: 'Is it safe to connect AI to our business data?', a: 'It can be, if the AI has limited permissions, sensitive actions need approval, and its activity is logged. The risk comes from giving an AI tool broad access because it was quicker to set up.' },
        ],
        related: ['custom-software', 'api-data-integration', 'ai-agents'],
    },
];

export const serviceBySlug = new Map(services.map((service) => [service.slug, service]));
