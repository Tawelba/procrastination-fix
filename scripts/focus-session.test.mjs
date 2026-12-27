import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../public/focus-session.js',import.meta.url),'utf8');
const key='procrastination-fix:focus-journey:v1';
function harness({storage=new Map(),blocked=false,length='5'}={}){
 let now=0, interval=null, doc={},win={},events=[],inputs={};
 function el(){return {textContent:'',value:'',hidden:false,dataset:{},style:{},attrs:{},child:{},events:{},classList:{add(){},remove(){},toggle(){}},querySelector(k){return this.child[k]??=el()},focus(){},select(){},contains(){return true},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,f){this.events[k]=f}}}
 const get=k=>inputs[k]??=el();const card={...el(),querySelector:get,querySelectorAll:()=>Array.from({length:5},()=>el())};get('[name="focus-duration"]:checked').value=length;
 const ls={getItem(k){if(blocked)throw Error('blocked');return storage.get(k)??null},setItem(k,v){if(blocked)throw Error('blocked');storage.set(k,v)},removeItem(k){if(blocked)throw Error('blocked');storage.delete(k)}};
 class Event{constructor(type){this.type=type}}
 class CustomEvent extends Event{constructor(type,{detail}){super(type);this.detail=detail}}
 vm.runInNewContext(code,{document:{getElementById:()=>card,activeElement:null,addEventListener:(k,f)=>doc[k]=f,dispatchEvent:e=>events.push([e.type,e.detail])},window:{addEventListener:(k,f)=>win[k]=f,confirm:()=>true},localStorage:ls,performance:{now:()=>now},setInterval:f=>{interval=f;return 1},clearInterval:()=>{interval=null},Event,CustomEvent,navigator:{clipboard:{writeText:async()=>{}}}});
 const trigger=(k,name='click')=>get(k).events[name]({preventDefault(){}});
 return {get,storage,events,trigger,submit(k='[data-focus-plan]'){trigger(k,'submit')},start(){get('#focus-task').value='Test task';get('#focus-action').value='Test action';trigger('[data-focus-plan]','submit')},tick(ms){now+=ms;interval?.()},exit(){win.pagehide()},storageEvent(value){win.storage({key,newValue:value})},pct:()=>get('[data-progress-percent]').textContent,record:()=>JSON.parse(storage.get(key)||'null')};
}
test('real elapsed time, paused time excluded, five minutes earns 20%',()=>{
 const b=harness();b.start();b.tick(60000);assert.equal(b.pct(),'4%');b.trigger('[data-pause-focus]');b.tick(300000);assert.equal(b.pct(),'4%');b.trigger('[data-pause-focus]');b.tick(240000);assert.equal(b.pct(),'20%');assert.equal(b.get('[data-focus-review]').hidden,false);assert.deepEqual(b.events.filter(e=>e[0]==='focus-milestone'),[['focus-milestone',5]]);
});
test('reload restores saved partial goal and running session paused, no closed time credited',()=>{
 const b=harness();b.start();b.tick(120000);b.exit();const c=harness({storage:b.storage});assert.equal(c.pct(),'8%');assert.equal(c.get('[data-pause-focus]').textContent,'Resume timer');c.tick(600000);assert.equal(c.pct(),'8%');c.trigger('[data-pause-focus]');c.tick(180000);assert.equal(c.pct(),'20%');assert.equal(c.events.filter(e=>e[0]==='focus-journey-resume').length,1);
});
test('five five-minute sessions award all milestones once, one goal retained after reset journey',()=>{
 const b=harness();for(let i=1;i<=5;i++){b.start();b.tick(300000);assert.equal(b.pct(),(i*20)+'%');if(i<5)b.submit('[data-focus-review]')}
 assert.equal(b.record().goals,1);assert.deepEqual(b.events.filter(e=>e[0]==='focus-milestone').map(e=>e[1]),[5,10,15,20,25]);assert.equal(b.events.filter(e=>e[0]==='focus-journey-complete').length,1);
 b.submit('[data-focus-review]');assert.equal(b.record().bank,0);assert.equal(b.record().goals,1);assert.equal(b.pct(),'0%');
});
test('25 minute session finishes only the remaining journey and never exceeds 100%',()=>{
 const b=harness();b.start();b.tick(300000);b.submit('[data-focus-review]');const c=harness({storage:b.storage,length:'25'});c.start();c.tick(3600000);assert.equal(c.pct(),'100%');assert.equal(c.record().goals,1);assert.deepEqual(c.events.filter(e=>e[0]==='focus-milestone').map(e=>e[1]),[10,15,20,25]);
});
test('early finished credits actual elapsed time, not a full milestone',()=>{
 const b=harness();b.start();b.tick(30000);b.trigger('[data-finish-focus]');assert.equal(b.pct(),'2%');assert.equal(b.events.filter(e=>e[0]==='focus-milestone').length,0);assert.equal(b.get('[data-focus-review]').hidden,false);
});
test('clearing saved progress removes focus data but not unrelated device keys',()=>{
 const storage=new Map([['unrelated','keep'],['procrastination-fix:next-step','old']]);const b=harness({storage});assert.equal(b.get('[data-saved-copy]').textContent,'old');b.start();b.tick(60000);b.trigger('[data-clear-journey]');assert.equal(storage.has(key),false);assert.equal(storage.get('unrelated'),'keep');assert.equal(b.pct(),'0%');
});
test('storage unavailable does not block the timer, corrupted values fail safely',()=>{
 const b=harness({blocked:true});b.start();b.tick(300000);assert.equal(b.pct(),'20%');assert.equal(b.get('[data-focus-review]').hidden,false);
 const c=harness({storage:new Map([[key,'bad json']])});assert.equal(c.pct(),'0%');
});
test('a stale tab cannot overwrite the updated progress saved by another tab',()=>{
 const a=harness();a.start();a.tick(60000);const b=harness({storage:a.storage});b.trigger('[data-pause-focus]');b.tick(30000);a.tick(1000);assert.equal(a.record().bank,90000);assert.equal(a.get('[data-pause-focus]').textContent,'Resume timer');
});
test('production timer has no simulation control or off-device identity',()=>{
 assert.doesNotMatch(code,/simulate|fetch\(|sendBeacon\(|visitorId|localStorage\.clear\(/i);
});
