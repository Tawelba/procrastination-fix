(() => {
  const card=document.getElementById('focus-session');
  if(!card)return;
  const find=s=>card.querySelector(s), plan=find('[data-focus-plan]'), running=find('[data-focus-running]'), review=find('[data-focus-review]');
  const task=find('#focus-task'), action=find('#focus-action'), next=find('#focus-next'), reflection=find('#focus-reflection');
  const clock=find('[data-focus-clock]'), pause=find('[data-pause-focus]'), status=find('[data-focus-status]'), announcement=find('[data-focus-result-announcement]'), progress=find('[data-journey-progress]');
  const miles=Array.from(card.querySelectorAll('[data-milestone]'));
  const key='procrastination-fix:focus-journey:v1', legacy='procrastination-fix:next-step', GOAL=1500000, STEP=300000;
  const labels=['First step taken','Building momentum','Staying consistent','Almost there','Focus goal achieved'];
  const results={elapsed:'Focus session complete',finished:'Task finished',stopped:'Session ended early'};
  const fresh=()=>({bank:0,goals:0,task:'',action:'',next:'',reflection:'',phase:'plan',remaining:0,outcome:'stopped'});
  const clamp=(v,max)=>Number.isFinite(v)?Math.max(0,Math.min(max,v)):0, short=(v,max=160)=>typeof v==='string'?v.slice(0,max):'';
  function decode(raw){
    let s=fresh(),p;try{p=JSON.parse(raw||'null')}catch{}
    if(!p||typeof p!=='object')return s;
    s.bank=clamp(p.bank,GOAL);s.goals=Math.floor(clamp(p.goals,Number.MAX_SAFE_INTEGER));
    s.task=short(p.task);s.action=short(p.action);s.next=short(p.next);s.reflection=short(p.reflection,300);
    s.remaining=clamp(p.remaining,GOAL-s.bank);
    s.phase=p.phase==='running'&&s.remaining>0&&s.task&&s.action?'running':p.phase==='review'?'review':'plan';
    s.outcome=Object.hasOwn(results,p.outcome)?p.outcome:'stopped';
    if(s.bank>=GOAL){s.phase='review';s.remaining=0;}return s;
  }
  let raw=null, storageOK=true;try{raw=localStorage.getItem(key)}catch{storageOK=false}
  let state=decode(raw);if(!raw&&storageOK){try{state.next=short(localStorage.getItem(legacy))}catch{}}
  let startedAt=null,baseBank=0,baseRemaining=0,interval=null,lastSave=0,previous=Math.floor(state.bank/STEP),lastRendered=-1;
  let eligibleReturn=state.bank>0&&state.bank<GOAL, returnSent=false;
  const event=(name,detail)=>document.dispatchEvent(detail===undefined?new Event(name):new CustomEvent(name,{detail}));
  function stopClock(){clearInterval(interval);interval=null;startedAt=null}
  function loadFields(){task.value=state.task;action.value=state.action;next.value=state.next;reflection.value=state.reflection}
  function syncOtherTab(value){
    stopClock();raw=value;state=decode(value);previous=Math.floor(state.bank/STEP);lastRendered=-1;loadFields();render();
    status.textContent='Progress changed in another tab. Continue in one tab; this timer is paused.';
  }
  function save(){
    if(!storageOK)return true;
    try{
      const current=localStorage.getItem(key);if(current!==raw){syncOtherTab(current);return false;}
      const value=JSON.stringify(state);localStorage.setItem(key,value);raw=value;localStorage.removeItem(legacy);
    }catch{storageOK=false;status.textContent='This browser cannot save progress; the current timer still works.'}
    return true;
  }
  function render(announce=false){
    const earned=Math.floor(state.bank/STEP), percent=Math.floor(state.bank/GOAL*100),full=state.bank>=GOAL;
    plan.hidden=state.phase!=='plan';running.hidden=state.phase!=='running';review.hidden=state.phase!=='review';
    find('[data-goal-count]').textContent=state.goals+' '+(state.goals===1?'goal':'goals');
    find('[data-journey-welcome]').textContent=full?'You reached your 25-minute focus goal.':state.bank>0&&state.phase==='plan'?'Welcome back. Your progress is right here.':'One goal. Five milestones. Your pace.';
    if(lastRendered!==percent){
      lastRendered=percent;find('[data-progress-percent]').textContent=percent+'%';find('[data-progress-minutes]').textContent=Math.floor(state.bank/60000)+' of 25 minutes';
      progress.value=percent;progress.textContent=percent+'%';progress.setAttribute('aria-valuetext',percent+' percent; '+Math.floor(state.bank/60000)+' of 25 minutes');
      miles.forEach((m,i)=>{const won=i<earned;m.dataset.state=won?'earned':i===earned?'next':'locked';m.querySelector('[data-node-number]').hidden=won;m.querySelector('[data-node-icon]').hidden=!won;m.querySelector('[data-milestone-status]').textContent=labels[i]+': '+(won?'earned':'not yet earned')});
      find('[data-reward-title]').textContent=earned?labels[earned-1]+'.':'Your first step is waiting.';
      find('[data-reward-description]').textContent=full?'25 minutes of focus time. Take a moment to celebrate.':earned?'Next milestone at '+((earned+1)*5)+' minutes.':'Earn your first milestone at 5 minutes.';
      find('[data-reward-check]').hidden=full;find('[data-reward-trophy]').hidden=!full;
    }
    if(announce&&earned>previous){announcement.textContent=labels[earned-1]+'. '+percent+' percent of your focus goal complete.';const badge=find('[data-journey-reward]');badge.classList.remove('journey-celebrate');void badge.offsetWidth;badge.classList.add('journey-celebrate')}
    previous=earned;
    const total=Math.ceil(state.remaining/1000);clock.textContent=String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');clock.dateTime='PT'+total+'S';
    pause.textContent=startedAt===null?'Resume timer':'Pause timer';find('[data-timer-label]').textContent=startedAt===null?'Paused':'Time left';
    find('[data-current-task]').textContent=state.task;find('[data-current-action]').textContent=state.action;
    find('[data-start-focus]').textContent=state.bank?'Continue focus session':'Start focus session';
    find('[data-long-duration]').textContent=state.bank?'Remaining goal':'25 minutes';
    find('[data-session-result]').textContent=full?'Focus goal achieved!':results[state.outcome];
    find('[data-review-copy]').textContent=full?'You reached 100%. Reflect on what worked, then start another journey.':'You have earned '+percent+'% of your 25-minute goal. Continue now or return when ready.';
    find('[data-reset-focus]').textContent=full?'Start a new journey':'Continue journey';
    find('[data-workbook-title]').textContent=full?'Keep your momentum going.':'Put your focus into practice.';
    find('[data-workbook-copy]').textContent=full?'Use the real Day 1 worksheet to record what helped you and choose your next step.':'Try the real Day 1 worksheet for choosing a task and reviewing your progress.';
    find('[data-saved-copy]').textContent=state.next;find('[data-saved-step]').hidden=!state.next;
  }
  function credit(now){
    if(startedAt===null)return;
    const before=Math.floor(state.bank/STEP),old=state.bank,elapsed=clamp(now-startedAt,baseRemaining);
    state.bank=Math.min(GOAL,baseBank+elapsed);state.remaining=Math.max(0,baseRemaining-elapsed);
    if(old<GOAL&&state.bank>=GOAL)state.goals++;
    const after=Math.floor(state.bank/STEP);
    if(after>before){
      if(!save())return;
      for(let i=before+1;i<=after;i++)event('focus-milestone',i*5);
      if(after===5)event('focus-journey-complete');
    }
    render(after>before);
  }
  function finish(outcome){
    if(state.phase!=='running')return;
    const moveFocus=outcome!=='elapsed'||running.contains(document.activeElement);
    stopClock();state.remaining=0;state.phase='review';state.outcome=outcome;
    if(!save())return;
    render();announcement.textContent=state.bank>=GOAL?'Focus goal achieved.':results[outcome];
    if(moveFocus)reflection.focus();if(outcome==='elapsed')event('focus-session-complete');
  }
  function update(){
    if(startedAt===null)return;
    const now=performance.now();credit(now);if(startedAt===null)return;
    if(state.remaining<=0||state.bank>=GOAL){finish('elapsed');return}
    if(now-lastSave>=1000){lastSave=now;save()}
  }
  function startClock(){
    if(state.remaining<=0||state.bank>=GOAL)return;
    stopClock();state.phase='running';baseBank=state.bank;baseRemaining=state.remaining;startedAt=performance.now();lastSave=startedAt;
    if(!save())return;
    if(eligibleReturn&&!returnSent){returnSent=true;event('focus-journey-resume')}
    render();interval=setInterval(update,250);
  }
  plan.addEventListener('submit',e=>{
    e.preventDefault();if(plan.hidden)return;
    const empty=[task,action].find(v=>!v.value.trim());if(empty){status.textContent='Enter a task and first action.';empty.focus();return}
    state.task=task.value.trim().slice(0,160);state.action=action.value.trim().slice(0,160);
    state.remaining=Math.min(GOAL-state.bank,find('[name="focus-duration"]:checked').value==='25'?GOAL:STEP);state.outcome='stopped';
    status.textContent='';startClock();if(startedAt!==null){pause.focus();event('focus-session-start')}
  });
  pause.addEventListener('click',()=>{
    if(state.phase!=='running')return;
    if(startedAt===null){startClock();if(startedAt!==null&&storageOK)status.textContent='Timer resumed.';return}
    update();if(state.phase!=='running'||startedAt===null)return;
    stopClock();if(save()){render();status.textContent=storageOK?'Timer paused. Progress saved in this browser.':'Timer paused. Progress cannot be saved in this browser.'}
  });
  function end(outcome){if(startedAt!==null)update();if(state.phase==='running')finish(outcome)}
  find('[data-finish-focus]').addEventListener('click',()=>end('finished'));
  find('[data-end-focus]').addEventListener('click',()=>end('stopped'));
  function saveNotes(){state.next=next.value.trim().slice(0,160);state.reflection=reflection.value.trim().slice(0,300);return save()}
  next.addEventListener('input',saveNotes);reflection.addEventListener('input',saveNotes);
  review.addEventListener('submit',e=>{
    e.preventDefault();if(review.hidden||!saveNotes())return;
    if(state.bank>=GOAL){state.bank=0;state.reflection='';previous=0;lastRendered=-1;eligibleReturn=false}
    if(state.next)state.action=state.next;
    state.phase='plan';state.remaining=0;loadFields();if(save()){render();action.focus()}
  });
  find('[data-copy-step]').addEventListener('click',async()=>{
    if(!saveNotes())return;
    const text=['Task: '+state.task,'First action: '+state.action,'Focus time: '+Math.floor(state.bank/60000)+' of 25 minutes','Reflection: '+state.reflection,'Next step: '+state.next].join('\n');
    try{await navigator.clipboard.writeText(text);status.textContent='Reflection copied. Paste it into your notes or workbook.'}catch{reflection.select();status.textContent='Clipboard access unavailable. Select and copy your notes manually.'}
  });
  find('[data-use-step]').addEventListener('click',()=>{action.value=state.next;action.focus()});
  find('[data-forget-step]').addEventListener('click',()=>{state.next='';next.value='';if(save()){render();status.textContent='Saved next step removed.';task.focus()}});
  find('[data-clear-journey]').addEventListener('click',()=>{
    if(!window.confirm('Clear all saved tasks, progress and achievements from this browser?'))return;
    stopClock();state=fresh();previous=0;lastRendered=-1;eligibleReturn=false;returnSent=false;
    try{localStorage.removeItem(key);localStorage.removeItem(legacy);raw=null}catch{storageOK=false}
    loadFields();render();status.textContent=storageOK?'Saved focus data cleared.':'Current progress cleared. Browser storage could not be accessed.';task.focus();
  });
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)syncOtherTab(e.key===null?null:e.newValue)});
  window.addEventListener('pagehide',()=>{if(startedAt!==null){update();stopClock();if(state.phase==='running')save()}});
  window.addEventListener('pageshow',()=>{if(startedAt===null)render();else update()});
  document.addEventListener('visibilitychange',()=>{if(startedAt!==null){update();if(document.visibilityState==='hidden'&&startedAt!==null)save()}});
  loadFields();['[data-journey-count]','[data-journey-panel]','[data-journey-workbook]','[data-journey-privacy]'].forEach(s=>find(s).hidden=false);render();
  if(!storageOK)status.textContent='This browser cannot save progress; you can still use the timer.';
})();
