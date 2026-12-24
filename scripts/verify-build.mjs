import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist');
const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else files.push(file);
  }
}
await walk(root);
const htmlFiles = files.filter((file) => file.endsWith('.html'));
let checked = 0;
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  assert.match(html, /id="main-content"/, `${file}: missing skip-link target`);
  assert.match(html, /<html\b[^>]*\bdata-palette="focus"/, `${file}: missing shared focus palette`);
  assert.doesNotMatch(html, /<script\b[^>]*>(?!\s*<\/script>)[\s\S]*?<\/script>/i, `${file}: inline script blocked by CSP`);
  assert.doesNotMatch(html, /<style\b/i, `${file}: inline stylesheet blocked by CSP`);
  const route = path.relative(root, file).replaceAll(path.sep, '/').replace(/index\.html$/, '');
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const value = match[1];
    if (/^(?:https?:|mailto:|data:)/.test(value)) continue;
    const url = new URL(value, `https://procrastination-fix.com/${route}`);
    const relative = decodeURIComponent(url.pathname).replace(/^\//, '');
    let target = path.resolve(root, relative);
    assert.ok(target === root || target.startsWith(root + path.sep), 'Link escaped output directory');
    let info;
    try { info = await stat(target); } catch {
      target = path.join(target, 'index.html');
      info = await stat(target).catch(() => null);
    }
    assert.ok(info, `${file}: missing target ${value}`);
    if (info.isDirectory()) target = path.join(target, 'index.html');
    if (url.hash && target.endsWith('.html')) {
      const content = await readFile(target, 'utf8');
      assert.ok(content.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), `${file}: missing anchor ${value}`);
    }
    checked++;
  }
}
assert.match(await readFile(path.join(root, '404.html'), 'utf8'), /name="robots" content="noindex, follow"/);
const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
assert.equal((sitemap.match(/<loc>/g) || []).length, 4);
assert.ok(sitemap.includes('<loc>https://procrastination-fix.com/7-day-procrastination-guide/</loc>'));
assert.ok(!sitemap.includes('404'));
assert.match(await readFile(path.join(root, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/procrastination-fix\.com\/sitemap\.xml/);
assert.equal((await readFile(path.join(root, 'pdf-guide.pdf'))).subarray(0, 5).toString(), '%PDF-');
assert.match(await readFile(path.join(root, '_headers'), 'utf8'), /script-src 'self'/);
const homepage = await readFile(path.join(root, 'index.html'), 'utf8');
assert.match(homepage, /href="\/7-day-procrastination-guide\/"/);
const guide = await readFile(path.join(root, '7-day-procrastination-guide', 'index.html'), 'utf8');
assert.match(guide, /<link rel="canonical" href="https:\/\/procrastination-fix\.com\/7-day-procrastination-guide\/"/);
assert.equal((guide.match(/<h2\b[^>]*>Day [1-7]:/g) || []).length, 7, 'The guide must render all seven lessons in HTML');
assert.match(guide, /href="\/#focus-session"/);
assert.match(guide, /href="\/pdf-guide\.pdf"[^>]*data-site-placement="guide"[^>]*\bdownload\b/);
const referralLinks = [...homepage.matchAll(/<a\b[^>]*href="https:\/\/get\.todoist\.io\/4ho427mf6tge-H"[^>]*>/g)];
assert.equal(referralLinks.length, 1, 'The homepage must have one verified Todoist referral link');
for (const [link] of referralLinks) {
  assert.match(link, /rel="[^"]*sponsored/, 'Referral link must declare sponsored');
  assert.match(link, /data-site-event="todoist_click"/, 'Referral link must be tracked');
  assert.match(link, /data-site-placement="walkthrough"/, 'Referral link must be in the walkthrough');
}
const trackedPdfLinks = [...homepage.matchAll(/<a\b[^>]*href="\/pdf-guide\.pdf"[^>]*data-site-event="pdf_click"[^>]*>/g)];
assert.equal(trackedPdfLinks.length, 3, 'The header, bento and lower PDF links must be tracked');
for (const [link] of trackedPdfLinks) assert.match(link, /\bdownload(?:[\s=>])/, 'PDF link must support direct download');
assert.doesNotMatch(homepage, /csgt3ohsx0hb/, 'Do not restore the old affiliate-program landing-page link');
console.log(`Passed: ${htmlFiles.length} HTML pages, ${checked} local links/assets, PDF signature, sitemap, robots, CSP-compatible scripts and 404 indexing.`);
