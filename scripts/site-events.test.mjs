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
async function execute(event, { host = origin, headers = {}, method = 'POST', path = '/api/site-event',
  permitted = true, unavailable = false, missing = false, invalidDecision = false, writeFailure = false,
  body, assetStatus = 200, assetHeaders = {} } = {}) {
  const writes = [], limitCalls = [];
  const env = {SITE_EVENTS: {writeDataPoint(p){if(writeFailure) throw new Error('unavailable'); writes.push(p);}},
    SITE_EVENT_RATE_LIMITER: {async limit(opts){limitCalls.push(opts); if(unavailable) throw new Error('unavailable'); return invalidDecision ? {} : {success:permitted};}},
    ASSETS:{fetch:async()=>new Response('pdf',{status:assetStatus,headers:assetHeaders})}};
  if (missing) delete env.SITE_EVENT_RATE_LIMITER;
  const request = new Request(host+path,{method,headers:{Origin:host,...headers},...(method==='POST'?{body:body??JSON.stringify(event)}:{})});
  const resp = await worker.fetch(request,env);
  return {status:resp.status,writes,limitCalls,response:resp};
}
async function submit(event, options) {
  const {status,writes} = await execute(event,options);
  return {status,writes};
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

test('anonymous shared budget controls analytics writes and never uses visitor attributes', async () => {
  const ev=entry('workbook_checkout_click','workbook');
  const accepted=await execute(ev,{headers:{'CF-Connecting-IP':'192.0.2.1'}});
  const second=await execute(ev,{headers:{'CF-Connecting-IP':'192.0.2.2','User-Agent':'synthetic'}});
  const denied=await execute(ev,{permitted:false});
  assert.equal(accepted.status,204);
  assert.deepEqual(accepted.limitCalls,[{key:'procrastination-fix:anonymous-events:v1'}]);
  assert.deepEqual(second.limitCalls,accepted.limitCalls);
  assert.deepEqual(accepted.writes,[{indexes:['workbook_checkout_click'],blobs:['workbook_checkout_click','workbook','youtube']}]);
  assert.equal(denied.status,429);
  assert.equal(denied.response.headers.get('Retry-After'),'60');
  assert.deepEqual(denied.writes,[]);
});

test('unavailable or malformed budget response fails closed for analytics only', async () => {
  const ev=entry('pdf_click','guide');
  for (const options of [{missing:true},{unavailable:true},{invalidDecision:true},{writeFailure:true}]) {
    const r=await execute(ev,options);
    assert.equal(r.status,503);
    assert.deepEqual(r.writes,[]);
  }
  const pdf=await execute(null,{method:'GET',path:'/pdf-guide.pdf',unavailable:true});
  assert.equal(pdf.status,200);
  assert.equal(await pdf.response.text(),'pdf');
  assert.deepEqual(pdf.writes,[]);
});

test('privacy opt-outs, previews, invalid inputs and invalid origins do not consume the budget', async () => {
  const ev=entry('page_view','home');
  for (const [event,options,status] of [
    [ev,{headers:{DNT:'1'}},204], [ev,{headers:{'Sec-GPC':'1'}},204],
    [ev,{host:'https://preview.example'},204], [ev,{headers:{Origin:'https://untrusted.example'}},403],
    [ev,{method:'GET'},405], [ev,{method:'OPTIONS'},405],
    [{...ev,unexpected:'synthetic'}, {}, 400], [ev,{body:'{invalid'},400],
    [ev,{body:JSON.stringify({...ev,source:'x'.repeat(300)})},400], [[],{},400],
  ]) {
    const r=await execute(event,options);
    assert.equal(r.status,status);
    assert.deepEqual(r.limitCalls,[]);
    assert.deepEqual(r.writes,[]);
  }
});

test('PDF analytics shares the event budget without denying the actual download', async () => {
  const options={method:'GET',path:'/pdf-guide.pdf',assetHeaders:{'Content-Type':'application/pdf','Cache-Control':'public, max-age=600'}};
  const success=await execute(null,options);
  const denied=await execute(null,{...options,permitted:false});
  assert.equal(success.status,200);
  assert.deepEqual(success.limitCalls,[{key:'procrastination-fix:anonymous-events:v1'}]);
  assert.deepEqual(success.writes,[{indexes:['pdf_served'],blobs:['pdf_served','guide','direct_or_unknown']}]);
  assert.equal(denied.status,200);
  assert.equal(await denied.response.text(),'pdf');
  assert.deepEqual(denied.writes,[]);
  assert.equal(denied.response.headers.get('Cache-Control'),'public, max-age=600');
  for (const overrides of [{headers:{Range:'bytes=0-10'}},{headers:{DNT:'1'}},{method:'HEAD'},{assetStatus:206},{host:'https://preview.example'}]) {
    const r=await execute(null,{...options,...overrides});
    assert.deepEqual(r.limitCalls,[]);
    assert.deepEqual(r.writes,[]);
  }
});

test('all dynamic responses mirror static protective headers, disallow CORS and are not cached', async () => {
  const text=await readFile(new URL('../public/_headers',import.meta.url),'utf8');
  const expected=text.split(/\r?\n/).map(line=>line.match(/^\s+([^:]+):\s*(.+)$/)).filter(Boolean).map(([,name,value])=>[name,value]);
  assert.ok(expected.length>=8);
  const ev=entry('page_view','home');
  for (const [event,options,status] of [[ev,{},204],[ev,{headers:{Origin:'https://untrusted.example'}},403],
    [null,{},400],[ev,{method:'OPTIONS'},405],[ev,{permitted:false},429],[ev,{missing:true},503],
    [ev,{headers:{DNT:'1'}},204]]) {
    const r=await execute(event,options);
    assert.equal(r.status,status);
    for (const [name,value] of expected) assert.equal(r.response.headers.get(name),value);
    assert.equal(r.response.headers.get('Cache-Control'),'no-store');
    assert.equal(r.response.headers.get('Access-Control-Allow-Origin'),null);
  }
});

test('WhatsApp tagging measures guide and premium interest without storing identity', async () => {
  const home = browser({path:'/?utm_source=WhatsApp'});
  home.click('workbook_sample_open','workbook');
  home.click('workbook_checkout_click','workbook');
  assert.deepEqual(home.events,[
    {name:'page_view',placement:'home',source:'whatsapp'},
    {name:'workbook_sample_open',placement:'workbook',source:'whatsapp'},
    {name:'workbook_checkout_click',placement:'workbook',source:'whatsapp'}
  ]);
  const guide = browser({path:'/7-day-procrastination-guide/',referrer:origin+'/?utm_source=whatsapp'});
  guide.click('pdf_click','guide');
  assert.equal(guide.events[0].source,'whatsapp');
  assert.equal(guide.events[1].source,'whatsapp');
  assert.equal(browser({referrer:'https://web.whatsapp.com/'}).events[0].source,'whatsapp');
  assert.equal(browser({referrer:'https://wa.me/'}).events[0].source,'whatsapp');
  assert.equal(browser({referrer:'https://whatsapp.com.evil.example/'}).events[0].source,'other');
  assert.equal(browser({path:'/?utm_source=whatsapp-private-number'}).events[0].source,'direct_or_unknown');
  assert.deepEqual(browser({path:'/?utm_source=whatsapp',gpc:true}).events,[]);
  for (const [name,placement] of [['page_view','home'],['pdf_click','guide'],['workbook_sample_open','workbook'],['workbook_checkout_click','workbook']]) {
    assert.deepEqual(await submit(entry(name,placement,'whatsapp')),{
      status:204,writes:[{indexes:[name],blobs:[name,placement,'whatsapp']}]
    });
  }
  assert.deepEqual(await submit(entry('page_view','home','whatsapp-private-number')),{status:400,writes:[]});
});

test('dedicated workbook route preserves anonymous WhatsApp attribution and offer events', async () => {
  const b=browser({path:'/workbook/?utm_source=whatsapp'});
  b.click('workbook_sample_open','workbook');
  b.click('workbook_checkout_click','workbook');
  assert.deepEqual(b.events, [
    {name:'page_view',placement:'workbook',source:'whatsapp'},
    {name:'workbook_sample_open',placement:'workbook',source:'whatsapp'},
    {name:'workbook_checkout_click',placement:'workbook',source:'whatsapp'},
  ]);
  assert.deepEqual(await submit(entry('page_view','workbook','whatsapp')), {
    status:204,writes:[{indexes:['page_view'],blobs:['page_view','workbook','whatsapp']}],
  });
  assert.deepEqual(browser({path:'/workbook/?utm_source=whatsapp',gpc:true}).events,[]);
});

test('journey analytics allows only coarse milestone labels and no task data', async () => {
  const b=browser({path:'/?utm_source=tiktok'});
  b.listeners['focus-milestone']({detail:5});
  b.listeners['focus-milestone']({detail:25});
  b.listeners['focus-milestone']({detail:'private text'});
  b.listeners['focus-journey-complete']();
  b.listeners['focus-journey-resume']();
  b.click('workbook_journey_click','focus_journey');
  assert.deepEqual(b.events.slice(1),[
    entry('focus_milestone','focus_5','tiktok'),entry('focus_milestone','focus_25','tiktok'),
    entry('focus_journey_complete','hero','tiktok'),entry('focus_journey_resume','hero','tiktok'),entry('workbook_journey_click','focus_journey','tiktok')
  ]);
  for(const event of b.events.slice(1))assert.equal((await submit(event)).status,204);
  assert.deepEqual(await submit(entry('focus_milestone','private text')),{status:400,writes:[]});
  assert.deepEqual(await submit({...entry('focus_milestone','focus_5'),task:'private task'}),{status:400,writes:[]});
  assert.deepEqual(await submit(entry('focus_milestone','focus_5'),{headers:{DNT:'1'}}),{status:204,writes:[]});
});

test('dedicated focus journey route preserves anonymous WhatsApp source and core events', async () => {
  const b=browser({path:'/focus-journey/?utm_source=whatsapp'});
  b.listeners['focus-session-start']();
  b.listeners['focus-milestone']({detail:5});
  b.click('workbook_journey_click','focus_journey');
  assert.deepEqual(b.events,[
    entry('page_view','focus_journey','whatsapp'),entry('focus_start','hero','whatsapp'),
    entry('focus_milestone','focus_5','whatsapp'),entry('workbook_journey_click','focus_journey','whatsapp')
  ]);
  for(const event of b.events) assert.equal((await submit(event)).status,204);
  assert.deepEqual(browser({path:'/focus-journey/?utm_source=whatsapp',gpc:true}).events,[]);
});


test('international marketplace links preserve aggregate checkout analytics and label the destination', async () => {
  const placements = ['workbook', 'workbook_whop', 'workbook_gumroad'];
  for (const route of ['/', '/workbook/']) {
    const b = browser({path:route+'?utm_source=tiktok'});
    for (const placement of placements) b.click('workbook_checkout_click', placement);
    assert.deepEqual(b.events.slice(1), placements.map(placement=>entry('workbook_checkout_click',placement,'tiktok')));
    for (const event of b.events.slice(1)) {
      assert.deepEqual(await submit(event), {status:204,writes:[{indexes:['workbook_checkout_click'],blobs:['workbook_checkout_click',event.placement,'tiktok']}]});
      assert.deepEqual(await submit(event,{headers:{'Sec-GPC':'1'}}), {status:204,writes:[]});
    }
  }
  for (const placement of placements.slice(1)) {
    assert.deepEqual(await submit(entry('workbook_sample_open', placement)), {status:400,writes:[]});
    const optedOut = browser({gpc:true});
    optedOut.click('workbook_checkout_click',placement);
    assert.deepEqual(optedOut.events,[]);
  }
  for (const file of ['index.html', 'workbook/index.html']) {
    const html = await readFile(new URL('../dist/'+file,import.meta.url),'utf8');
    for (const [url,placement,price] of [
      ['https://whop.com/procrastination-fix-com/the-30-day-focus-workbook/','workbook_whop','$9.99'],
      ['https://tawelbatech.gumroad.com/l/30-day-focus-workbook','workbook_gumroad','$9.99'],
    ]) {
      const anchors = [...html.matchAll(/<a\b[^>]*data-site-event="workbook_checkout_click"[^>]*>[\s\S]*?<\/a>/g)];
      const link = anchors.find(([markup])=>markup.includes('href="'+url+'"'));
      assert.ok(link, file+' is missing '+url);
      assert.ok(link[0].includes('data-site-placement="'+placement+'"'));
      assert.ok(link[0].includes(price));
      assert.ok(link[0].includes('USD'));
    }
    assert.ok(html.indexOf('Buy on Payhip') < html.indexOf('Other international purchase options'));
  }
});

test('public guide is delivered before a slow optional analytics budget settles', async () => {
  const original = new Response('synthetic PDF content', {headers:{'Content-Type':'application/pdf','ETag':'"guide-fixture"'}});
  let resolveBudget, calls = 0;
  const blockedBudget = new Promise(resolve => { resolveBudget = resolve; });
  const pending = [], writes = [];
  const env = {
    ASSETS:{fetch:async()=>original},
    SITE_EVENT_RATE_LIMITER:{limit(){calls++;return blockedBudget}},
    SITE_EVENTS:{writeDataPoint(point){writes.push(point)}},
  };
  let returned = false;
  const download = worker.fetch(new Request(origin+'/pdf-guide.pdf'),env,{waitUntil(promise){pending.push(promise)}})
    .then(response => {returned = true;return response});
  try {
    await new Promise(setImmediate);
    assert.equal(returned,true,'the PDF response must not wait for the analytics budget');
    assert.equal(calls,1);
    assert.equal(pending.length,1);
    assert.deepEqual(writes,[]);
    const response = await download;
    assert.equal(response,original,'the asset response, including headers and body, must not be replaced');
    assert.equal(response.headers.get('ETag'),'"guide-fixture"');
    assert.equal(await response.text(),'synthetic PDF content');
  } finally {
    resolveBudget({success:true});
    await download;
    await Promise.all(pending);
  }
  assert.deepEqual(writes,[{indexes:['pdf_served'],blobs:['pdf_served','guide','direct_or_unknown']}]);
});

test('delayed denied or failing analytics never interrupts an already delivered guide', async () => {
  for (const outcome of ['denied','invalid','rejected','write-failure']) {
    let resolveBudget, rejectBudget;
    const budget = new Promise((resolve,reject)=>{resolveBudget=resolve;rejectBudget=reject});
    const pending=[],writes=[];
    const original = new Response('pdf');
    const env={
      ASSETS:{fetch:async()=>original},
      SITE_EVENT_RATE_LIMITER:{limit:()=>budget},
      SITE_EVENTS:{writeDataPoint(point){if(outcome==='write-failure')throw Error('synthetic failure');writes.push(point)}}
    };
    let returned=false;
    const download=worker.fetch(new Request(origin+'/pdf-guide.pdf'),env,{waitUntil(promise){pending.push(promise)}})
      .then(response=>{returned=true;return response});
    try {
      await new Promise(setImmediate);
      assert.equal(returned,true,outcome+' must never block the asset');
      assert.equal(pending.length,1);
      assert.equal(await (await download).text(),'pdf');
    } finally {
      if(outcome==='rejected')rejectBudget(new Error('synthetic outage'));
      else resolveBudget(outcome==='invalid'?{}:{success:outcome==='write-failure'});
      await download;await Promise.all(pending);
    }
    assert.deepEqual(writes,[]);
  }
});

test('article placement is fixed, anonymous and respects privacy signals', async () => {
  const b = browser({path:'/start-when-overwhelmed/?utm_source=google'});
  assert.deepEqual(b.events, [entry('page_view','article_overwhelmed','google')]);
  assert.deepEqual(await submit(b.events[0]), {status:204,writes:[{indexes:['page_view'],blobs:['page_view','article_overwhelmed','google']}]});
  assert.deepEqual(await submit(entry('page_view','article_private')), {status:400,writes:[]});
  assert.deepEqual(browser({path:'/start-when-overwhelmed/',gpc:true}).events,[]);
});

test('student guide uses a fixed anonymous page label without personal study data', async () => {
  const b = browser({path:'/stop-procrastinating-on-assignments/?utm_source=google'});
  assert.deepEqual(b.events, [entry('page_view','article_student','google')]);
  assert.deepEqual(await submit(b.events[0]), {status:204,writes:[{indexes:['page_view'],blobs:['page_view','article_student','google']}]});
  assert.deepEqual(await submit(entry('page_view','article_student_private')), {status:400,writes:[]});
  assert.deepEqual(browser({path:'/stop-procrastinating-on-assignments/',gpc:true}).events, []);
  assert.deepEqual(browser({path:'/stop-procrastinating-on-assignments/',dnt:'1'}).events, []);
});
test('work guide records only a fixed anonymous page label and respects privacy signals', async () => {
  const b = browser({path:'/perfectionism-at-work/?utm_source=google'});
  assert.deepEqual(b.events, [entry('page_view','article_work','google')]);
  assert.deepEqual(await submit(b.events[0]), {status:204,writes:[{indexes:['page_view'],blobs:['page_view','article_work','google']}]});
  assert.deepEqual(await submit(entry('page_view','article_work_private')), {status:400,writes:[]});
  assert.deepEqual(browser({path:'/perfectionism-at-work/',gpc:true}).events, []);
  assert.deepEqual(browser({path:'/perfectionism-at-work/',dnt:'1'}).events, []);
});
