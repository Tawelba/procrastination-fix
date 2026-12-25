import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../worker/site-events.mjs';

const script = await readFile(new URL('../public/site-events.js', import.meta.url), 'utf8');
const origin = 'https://procrastination-fix.com';
class Element {
  constructor(dataset = null) { this.dataset = dataset; }
  closest(selector) { assert.equal(selector, 'a[data-site-event]'); return this.dataset ? this : null; }
}
function browser({ path = '/', referrer = '', gpc = false, dnt = '0', beacon = true } = {}) {
  const events = [], listeners = {};
  const navigator = { globalPrivacyControl: gpc, doNotTrack: dnt, sendBeacon(url, body) {
    assert.equal(url, '/api/site-event');
    if (beacon) events.push(JSON.parse(body));
    return beacon;
  } };
  vm.runInNewContext(script, {
    navigator, location: new URL(path, origin), URL, URLSearchParams, Element,
    document: { referrer, addEventListener(name, fn) { listeners[name] = fn; } },
    fetch(url, opts) {
      assert.equal(url, '/api/site-event'); assert.equal(opts.keepalive, true);
      events.push(JSON.parse(opts.body)); return Promise.resolve();
    },
  });
  return { events, listeners, click(name, placement, type = 'click', button = 0) {
    let prevented = false;
    listeners[type]?.({ button, target: new Element({siteEvent: name,sitePlacement: placement}), preventDefault() { prevented = true; }});
    assert.equal(prevented, false, 'navigation must never be canceled');
  } };
}
test('checkout and sample use distinct, continuity-preserving events', () => {
  const b = browser({path: '/?utm_source=YouTube'});
  b.click('workbook_checkout_click', 'workbook');
  b.click('workbook_sample_open', 'workbook', 'auxclick', 1);
  b.click('workbook_sample_open', 'workbook', 'auxclick', 2);
  assert.deepEqual(b.events, [
    {name:'page_view',placement:'home',source:'youtube'},
    {name:'workbook_checkout_click',placement:'workbook',source:'youtube'},
    {name:'workbook_sample_open',placement:'workbook',source:'youtube'},
  ]);
});
test('same-origin tagged homepage retains source on next guide page; unknown tag stays internal', () => {
  const b = browser({path:'/7-day-procrastination-guide/',referrer:origin+'/?utm_source=tiktok'});
  b.click('pdf_click','guide');
  assert.equal(b.events[0].source,'tiktok');
  assert.equal(b.events[1].source,'tiktok');
  assert.equal(browser({path:'/',referrer:origin+'/7-day-procrastination-guide/?utm_source=someone@example.com'}).events[0].source,'internal');
  assert.equal(browser({path:'/?utm_source=google',referrer:origin+'/?utm_source=tiktok'}).events[0].source,'google');
  assert.equal(browser({path:'/7-day-procrastination-guide/',referrer:origin+'/?utm_source=test'}).events[0].source,'test');
  assert.equal(browser({referrer:'https://procrastination-fix.com.evil.example/?utm_source=tiktok'}).events[0].source,'other');
  assert.equal(browser({referrer:'https://youtube.com.evil.example/?utm_source=youtube'}).events[0].source,'other');
});
test('external referrals and beacon fallback retain only known source', () => {
  const b = browser({referrer:'https://www.youtube.com/watch?v=private',beacon:false});
  b.click('workbook_checkout_click','workbook');
  assert.deepEqual(b.events[1],{name:'workbook_checkout_click',placement:'workbook',source:'youtube'});
  assert.equal(browser({referrer:'https://example.com/?utm_source=tiktok'}).events[0].source,'other');
});
test('browser GPC/DNT prevents all event capture', () => {
  for (const flags of [{gpc:true},{dnt:'1'}]) {
    const b = browser({...flags,path:'/7-day-procrastination-guide/',referrer:origin+'/?utm_source=test'}); b.click('workbook_checkout_click','workbook');
    assert.deepEqual(b.events,[]); assert.equal(Object.keys(b.listeners).length,0);
  }
});
const entry = (name, placement, source = 'youtube') => ({name,placement,source});
async function submit(event, { host = origin, headers = {}, method = 'POST' } = {}) {
  const writes = [];
  const env = {SITE_EVENTS: {writeDataPoint(p){writes.push(p);}}, ASSETS:{fetch:async()=>new Response('pdf')}};
  const request = new Request(host+'/api/site-event',{method,headers:{Origin:host,...headers},...(method==='POST'?{body:JSON.stringify(event)}:{})});
  const resp = await worker.fetch(request,env);
  return {status:resp.status,writes};
}
test('worker accepts distinct real events with correct schema and rejects unapproved labels', async () => {
  for(const name of ['workbook_checkout_click','workbook_sample_open']) {
    const r = await submit(entry(name,'workbook'));
    assert.deepEqual(r,{status:204,writes:[{indexes:[name],blobs:[name,'workbook','youtube']}]});
  }
  for(const ev of [entry('workbook_checkout_click','unknown'),entry('workbook_sample_open','workbook','email@example.com'),entry('not_allowed','workbook')]) {
    assert.deepEqual(await submit(ev),{status:400,writes:[]});
  }
  assert.equal((await submit(entry('pdf_click','guide'))).status,204);
});
test('worker respects privacy opt-outs, cross-origin rejection and preview isolation', async () => {
  const ev=entry('workbook_checkout_click','workbook');
  for(const headers of [{'Sec-GPC':'1'},{DNT:'1'}]) assert.deepEqual(await submit(ev,{headers}),{status:204,writes:[]});
  assert.deepEqual(await submit(ev,{headers:{Origin:'https://untrusted.example'}}),{status:403,writes:[]});
  assert.deepEqual(await submit(ev,{host:'https://preview.example'}),{status:204,writes:[]});
  assert.deepEqual(await submit(ev,{method:'GET'}),{status:405,writes:[]});
});

test('production HTML exposes both tracked workbook links and analytics handler', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert.match(html, /<a\b[^>]*href="https:\/\/payhip\.com\/buy\?link=ZPepF"[^>]*data-site-event="workbook_checkout_click"[^>]*data-site-placement="workbook"/);
  assert.match(html, /<a\b[^>]*href="\/workbook-day-1-sample\.pdf"[^>]*target="_blank"[^>]*data-site-event="workbook_sample_open"[^>]*data-site-placement="workbook"/);
  assert.match(html, /<script\b[^>]*src="\/site-events\.js"/);
});
