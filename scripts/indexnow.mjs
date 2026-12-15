// Tells Bing and other IndexNow search engines about every URL in the live sitemap.
// Run after publishing or changing content: node scripts/indexnow.mjs
// (Google does not use IndexNow; it reads the sitemap through Search Console.)
import { readdir } from 'node:fs/promises';

const site = 'https://imadi-technologies.com';
const keyFile = (await readdir(new URL('../public/', import.meta.url))).find((name) => /^[0-9a-f]{32}\.txt$/.test(name));
if (!keyFile) throw new Error('IndexNow key file not found in public/.');
const key = keyFile.slice(0, -4);

const live = await fetch(`${site}/${keyFile}`);
if (!live.ok || (await live.text()).trim() !== key) throw new Error('The key file is not live yet. Deploy first.');

const sitemap = await (await fetch(`${site}/sitemap.xml`)).text();
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].replace(/&amp;/g, '&'));
const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${keyFile}`, urlList }),
});
console.log(`Submitted ${urlList.length} URLs: HTTP ${response.status} ${await response.text()}`);
