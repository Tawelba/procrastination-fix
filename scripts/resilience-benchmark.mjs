// Local synthetic resilience benchmark; no network or live analytics calls.
import candidate from '../worker/site-events.mjs';
import {execFileSync} from 'node:child_process';
const baselineRef = '4d17b8ff3f7118e96b9a290833790a06d1afed50';
const baseline = (await import('data:text/javascript;base64,' + execFileSync('git', ['show', baselineRef + ':worker/site-events.mjs'], {cwd:new URL('../',import.meta.url)}).toString('base64'))).default;
let worker;
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const pdf = await readFile(new URL('../public/pdf-guide.pdf', import.meta.url));
const expected = createHash('sha256').update(pdf).digest('hex');
const origin='https://procrastination-fix.com';
const percent=(a,p)=>a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*p)-1];
async function batch(n, delay, type, unavailable=false) {
 const timings=[],pending=[],writes=[];let calls=0,assets=0;
 const env={ASSETS:{fetch:async()=>{assets++;return new Response(pdf,{headers:{'Content-Type':'application/pdf','X-Test-Asset':'synthetic'}})}},
 SITE_EVENT_RATE_LIMITER:{async limit(){const index=++calls;await new Promise(r=>setTimeout(r,delay));if(unavailable)throw Error('synthetic outage');return {success:index<=120}}},
 SITE_EVENTS:{writeDataPoint(point){writes.push(point)}}};
 const ctx={waitUntil(p){pending.push(p)}};
 const begin=performance.now();
 const statuses=await Promise.all(Array.from({length:n},async(_,i)=>{
  const isPdf=type==='pdf'||(type==='mixed'&&i%2===0);
  const request=isPdf?new Request(origin+'/pdf-guide.pdf'):new Request(origin+'/api/site-event',{method:'POST',headers:{Origin:origin},body:JSON.stringify({name:'page_view',placement:'home',source:'test'})});
  const started=performance.now();const result=await worker.fetch(request,env,ctx);
  if(isPdf){assert.equal(result.status,200);assert.equal(result.headers.get('X-Test-Asset'),'synthetic');assert.equal(createHash('sha256').update(Buffer.from(await result.arrayBuffer())).digest('hex'),expected);timings.push(performance.now()-started)}
  return [isPdf?'pdf':'event',result.status];
 }));
 const delivery=performance.now()-begin;
 await Promise.all(pending);
 const total=performance.now()-begin;
 assert.equal(writes.length,unavailable?0:Math.min(n,120));
 if(type==='mixed'){assert.equal(assets,n/2);assert.ok(statuses.filter(([kind])=>kind==='event').every(([,status])=>unavailable?status===503:[204,429].includes(status)))}
 return {type,n,delay,unavailable,pdf_count:timings.length,pdf_p50_ms:+percent(timings,.5).toFixed(1),pdf_p95_ms:+percent(timings,.95).toFixed(1),delivery_ms:+delivery.toFixed(1),background_complete_ms:+total.toFixed(1),analytics_writes:writes.length,analytics_calls:calls,event_statuses:Object.fromEntries([204,429,503].map(s=>[s,statuses.filter(([k,v])=>k==='event'&&v===s).length]))}
}
const rows=[];
for(const [n,delay,type,fail] of [[1,250,'pdf',false],[50,250,'pdf',false],[100,250,'pdf',false],[200,250,'mixed',false],[100,250,'pdf',true]]){
 const runs={baseline:[],candidate:[]};
 for(let i=0;i<3;i++)for(const [label,impl] of (i%2===0?[['baseline',baseline],['candidate',candidate]]:[['candidate',candidate],['baseline',baseline]])){
  worker=impl;runs[label].push(await batch(n,delay,type,fail))
 }
 const median=(label,field)=>percent(runs[label].map(r=>r[field]),.5);
 rows.push({n,delay,type,fail,baseline_pdf_p95_ms:median('baseline','pdf_p95_ms'),candidate_pdf_p95_ms:median('candidate','pdf_p95_ms'),baseline_analytics_writes:runs.baseline[0].analytics_writes,candidate_analytics_writes:runs.candidate[0].analytics_writes,baseline_event_statuses:runs.baseline[0].event_statuses,candidate_event_statuses:runs.candidate[0].event_statuses,total_verified_pdf_bodies:runs.baseline.concat(runs.candidate).reduce((sum,r)=>sum+r.pdf_count,0)});
}
console.log(JSON.stringify({pdf_bytes:pdf.length,scenario_repetitions:3,rows},null,2));
