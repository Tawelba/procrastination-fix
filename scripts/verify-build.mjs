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
assert.equal((sitemap.match(/<loc>/g) || []).length, 9);
assert.ok(sitemap.includes('<loc>https://procrastination-fix.com/workbook/</loc>'));
assert.ok(sitemap.includes('<loc>https://procrastination-fix.com/focus-journey/</loc>'));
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

// A fragment is invisible to link-preview crawlers; each offer therefore has
// its own public HTML route and its own preview image.
const workbook = await readFile(path.join(root, 'workbook', 'index.html'), 'utf8');
const journey = await readFile(path.join(root, 'focus-journey', 'index.html'), 'utf8');
const cards = [
  [homepage, '/', 'Procrastination Fix | Small steps. Visible progress.', 'og-home-v3.jpg'],
  [journey, '/focus-journey/', 'Free Focus Journey | Make five minutes count', 'og-focus-journey-v1.jpg'],
  [guide, '/7-day-procrastination-guide/', 'Free 7-Day Procrastination Guide', 'og-guide-v2.jpg'],
  [workbook, '/workbook/', '30-Day Focus Workbook | Preview 5 pages free', 'og-workbook-v2.jpg'],
];
for (const [html, route, title, image] of cards) {
  const url = 'https://procrastination-fix.com' + route;
  assert.ok(html.includes(`<meta property="og:title" content="${title}"`));
  assert.ok(html.includes(`<meta property="og:url" content="${url}"`));
  assert.ok(html.includes(`<meta property="og:image" content="https://procrastination-fix.com/${image}"`));
  assert.ok(html.includes(`<meta name="twitter:image" content="https://procrastination-fix.com/${image}"`));
  assert.ok(html.includes('<meta property="og:image:width" content="1200"'));
  assert.ok(html.includes('<meta property="og:image:height" content="630"'));
  assert.ok(html.includes('<meta property="og:image:alt" content="'));
  const asset = await readFile(path.join(root, image));
  assert.deepEqual([...asset.subarray(0, 2)], [255, 216], 'Preview must be a JPEG');
  assert.ok(asset.length < 500_000, 'Preview must be lightweight');
}
assert.deepEqual(await readFile(path.join(root, 'og-image.jpg')), await readFile(path.join(root, 'og-home-v3.jpg')), 'Old image URL must also reflect current branding');
assert.doesNotMatch(homepage, /Stop Procrastinating For Good/);
assert.match(homepage, /id="workbook"/);
assert.match(workbook, /<h1[^>]*id="workbook-title"[^>]*>The 30-Day Focus Workbook<\/h1>/);
assert.match(workbook, /href="\/workbook-day-1-sample\.pdf"[^>]*target="_blank"[^>]*data-site-event="workbook_sample_open"/);
assert.match(workbook, /href="https:\/\/payhip\.com\/buy\?link=ZPepF"[^>]*data-site-event="workbook_checkout_click"/);
assert.ok(workbook.indexOf('Preview 5 pages free (PDF, new tab)') < workbook.indexOf('What you get'), 'Sample must be visible before detailed feature list');
assert.deepEqual(files.filter(file => file.endsWith('.pdf')).map(file => path.basename(file)).sort(), ['pdf-guide.pdf', 'workbook-day-1-sample.pdf'], 'No paid workbook or private draft in public build');
console.log('Passed: four distinct social cards, current fallback image, public sample destination, checkout and PDF allowlist.');


// Canonical green/gold identity: a fresh favicon URL prevents old purple cache,
// and every offer landing page uses the same accessible wordmark.
const mark=await readFile(path.join(root,'brand-mark.svg'),'utf8');
assert.match(mark, /#E5C772/);assert.match(mark, /#245C59/);assert.match(mark, /#A9DFD5/);
assert.equal(await readFile(path.join(root,'favicon.svg'),'utf8'),mark);
for(const html of [homepage,guide,workbook,journey]){
  assert.match(html, /rel="icon"[^>]*href="\/brand-mark\.svg"/);
  assert.match(html, /<img[^>]*src="\/brand-mark\.svg"[^>]*alt=""/);
}
for(const file of htmlFiles)assert.match(await readFile(file,'utf8'),/rel="icon"[^>]*href="\/brand-mark\.svg"/);
console.log('Passed: consistent green/gold brand mark in headers and favicon on all pages.');


// Preserve the approved hero visual cues without changing the established heading type scale.
assert.match(homepage, /<h1 class="max-w-xl text-balance text-4xl font-black leading-\[1\.04\] tracking-\[-\.055em\] sm:text-5xl lg:text-7xl"/);
assert.match(homepage, /class="journey-eyebrow-icon"><svg[^>]*aria-hidden="true"/);
assert.match(homepage, /class="journey-hero-privacy"><svg[^>]*aria-hidden="true"/);
assert.ok(homepage.includes('Your task, reflection and focus progress stay in this browser. No account required. Clearing browser data removes saved progress.'));
for(const label of ['Choose one clear task.', 'Focus, five minutes at a time.', 'Reflect and repeat.']) assert.ok(homepage.includes(label));
assert.equal((homepage.match(/id="focus-session"/g)||[]).length,1);
assert.match(homepage,/data-clear-journey/);
assert.doesNotMatch(homepage,/Simulate 5 minutes/);
console.log('Passed: preview icons, three-step explanation, full privacy notice and original hero type scale.');

// Dedicated sharing route runs precisely the original timer component.
assert.equal((journey.match(/id="focus-session"/g)||[]).length,1);
assert.match(journey,/src="\/focus-session\.js"/);
assert.match(journey,/href="\/#todoist-walkthrough"/);
assert.match(journey,/href="\/#how-it-works"/);
assert.match(journey,/href="\/workbook\/"[^>]*data-site-event="workbook_journey_click"/);
assert.match(journey,/data-clear-journey/);
assert.doesNotMatch(journey,/Simulate 5 minutes/);
assert.ok(journey.includes('Your task, reflection and focus progress stay in this browser.'));
console.log('Passed: dedicated Focus Journey uses the original timer and privacy protections.');

// Discoverable, indexable first practical article and independent search metadata.
const article = await readFile(path.join(root, 'start-when-overwhelmed', 'index.html'), 'utf8');
assert.equal(htmlFiles.length, 10);
assert.ok(sitemap.includes('<loc>https://procrastination-fix.com/start-when-overwhelmed/</loc>'));
assert.match(article, /<link rel="canonical" href="https:\/\/procrastination-fix\.com\/start-when-overwhelmed\/"\s*\/?>/);
assert.ok(article.includes('Worked example'));
assert.ok(article.includes('href="/focus-journey/"'));
assert.ok(homepage.includes('href="/start-when-overwhelmed/"'));
assert.ok(guide.includes('href="/start-when-overwhelmed/"'));
assert.ok(homepage.includes('<title>Stop Procrastinating: Start with 5 Minutes | Procrastination Fix</title>'));
assert.ok(workbook.includes('<title>30-Day Focus Workbook for Procrastination | Preview 5 Pages</title>'));
assert.ok(journey.includes('Free 5-Minute Focus Timer'));

assert.ok(article.includes('<meta property="og:title" content="How to Start When You Feel Overwhelmed"'));
assert.ok(article.includes('<meta property="og:description" content="Choose one small action and give it five minutes. A practical example and free focus timer."'));
for (const tag of ['property="og:image"', 'name="twitter:image"']) {
  assert.ok(article.includes('<meta '+tag+' content="https://procrastination-fix.com/og-overwhelmed-v1.jpg"'));
}
assert.ok(article.includes('<meta property="og:image:width" content="1200"'));
assert.ok(article.includes('<meta property="og:image:height" content="630"'));
assert.ok(article.includes('<meta property="og:image:alt" content="Feeling overwhelmed?'));
const guideCard = await readFile(path.join(root, 'og-overwhelmed-v1.jpg'));
assert.deepEqual([...guideCard.subarray(0, 2)], [255, 216]);
assert.ok(guideCard.length < 500_000);
assert.notDeepEqual(guideCard, await readFile(path.join(root, 'og-home-v3.jpg')));
console.log('Passed: dedicated guide share card, accurate description and accessible image text.');

const student = await readFile(path.join(root, 'stop-procrastinating-on-assignments', 'index.html'), 'utf8');
assert.ok(sitemap.includes('<loc>https://procrastination-fix.com/stop-procrastinating-on-assignments/</loc>'));
assert.ok(student.includes('rel="canonical" href="https://procrastination-fix.com/stop-procrastinating-on-assignments/"'));
assert.ok(student.includes('name="robots" content="index, follow"'));
for (const route of ['/focus-journey/', '/workbook/', '/7-day-procrastination-guide/', '/start-when-overwhelmed/']) assert.ok(student.includes('href="' + route + '"'));
for (const parent of [homepage, guide, article]) assert.ok(parent.includes('href="/stop-procrastinating-on-assignments/"'));
assert.ok(student.includes('href="https://doi.org/10.1016/j.paid.2010.01.029"'));
for (const tag of ['property="og:image"', 'name="twitter:image"']) assert.ok(student.includes('<meta ' + tag + ' content="https://procrastination-fix.com/og-student-assignment-v1.jpg"'));
assert.ok(student.includes('<meta property="og:image:width" content="1200"'));
assert.ok(student.includes('<meta property="og:image:height" content="630"'));
const studentCard = await readFile(path.join(root, 'og-student-assignment-v1.jpg'));
assert.deepEqual([...studentCard.subarray(0, 2)], [255, 216]);
assert.ok(studentCard.length < 500_000);
assert.notDeepEqual(studentCard, guideCard);
console.log('Passed: student article metadata, links, sources, sitemap and independent share card.');
for (const icon of ['study-barrier-unclear.png','study-barrier-split.png','study-barrier-distraction.png']) {
  assert.ok(student.includes('src="/' + icon + '"'));
  const png=await readFile(path.join(root,icon));
  assert.deepEqual([...png.subarray(0,8)], [137,80,78,71,13,10,26,10]);
  assert.equal(png.readUInt32BE(16),224);
  assert.equal(png.readUInt32BE(20),224);
}
console.log('Passed: all three approved Video 25 visual cues have accessible text equivalents.');
assert.ok(homepage.includes('id="practical-guides"'));
for (const [slug, image, label] of [
  ['/start-when-overwhelmed/', 'guide-overwhelm-illustration.svg', 'guide-overwhelm'],
  ['/stop-procrastinating-on-assignments/', 'guide-student-illustration.svg', 'guide-student'],
  ['/perfectionism-at-work/', 'guide-work-illustration.svg', 'guide-work']
]) {
  assert.equal([...homepage.matchAll(new RegExp('href="' + slug + '"', 'g'))].length, 1, 'One semantic card link per article');
  assert.ok(homepage.includes('src="/' + image + '"'));
  assert.ok(homepage.includes('aria-labelledby="' + label + '"'));
  assert.ok(homepage.includes('id="' + label + '"'));
  const cover=await readFile(path.join(root,image), 'utf8');
  assert.match(cover, /^<svg\b/);
  assert.doesNotMatch(cover, /<script\b|<foreignObject\b/i);
}
console.log('Passed: responsive editorial cards link to both articles, with image dimensions and accessible names.');
const work = await readFile(path.join(root, 'perfectionism-at-work', 'index.html'), 'utf8');
assert.ok(sitemap.includes('<loc>https://procrastination-fix.com/perfectionism-at-work/</loc>'));
assert.ok(work.includes('rel="canonical" href="https://procrastination-fix.com/perfectionism-at-work/"'));
assert.ok(work.includes('name="robots" content="index, follow"'));
for (const route of ['/focus-journey/', '/workbook/', '/7-day-procrastination-guide/']) assert.ok(work.includes('href="' + route + '"'));
for (const parent of [homepage,guide,article]) assert.ok(parent.includes('href="/perfectionism-at-work/"'));
assert.ok(work.includes('href="https://doi.org/10.1002/per.2098"'));
for (const tag of ['property="og:image"', 'name="twitter:image"']) assert.ok(work.includes('<meta ' + tag + ' content="https://procrastination-fix.com/og-perfectionism-work-v1.jpg"'));
const workCard = await readFile(path.join(root, 'og-perfectionism-work-v1.jpg'));
assert.deepEqual([...workCard.subarray(0,2)], [255,216]);
assert.ok(workCard.length < 500_000);
assert.notDeepEqual(workCard, studentCard);
console.log('Passed: work edition links, metadata, sitemap, sources, share card.');

assert.ok(work.includes('href="https://doi.org/10.1111/joop.70050"'));
assert.ok(work.includes('[Confirm figures]'));
assert.ok(work.includes('required approvals before sharing'));
