/* Overknit. A deterministic agent that protects time away from work.
 * One slot is 30 minutes. Jobs can pause at slot boundaries.
 * No external packages, no telemetry and no network in this file. */
(function(host,create){
  if(typeof module==='object'&&module.exports)module.exports=create();
  else host.Overknit=create();
})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const add=a=>a.reduce((s,n)=>s+n,0);
const pad=n=>String(n).padStart(2,'0');
const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const date=(s,i=0)=>new Date(Date.parse(s+'T00:00:00Z')+86400000*i).toISOString().slice(0,10);
const valid=s=>typeof s==='string'&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&date(s)===s;
const integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
function guard(ok,why){if(!ok)throw new Error(why)}
function check(board){
  guard(board&&valid(board.asOf),'A valid starting date is required');
  guard(board.fetched===undefined||valid(board.fetched),'Invalid snapshot date');
  guard(typeof board.repository==='string'&&/^[A-Za-z0-9._-]{1,100}\/[A-Za-z0-9._-]{1,100}$/.test(board.repository),'Expected owner/repository');
  guard(Array.isArray(board.items)&&board.items.length<=100&&typeof board.truncated==='boolean','Expected a bounded board');
  const ids=new Set();
  for(const x of board.items){
    guard(x&&Number.isSafeInteger(x.id)&&x.id>=1&&!ids.has(x.id),'Expected a unique positive issue number');
    ids.add(x.id);
    guard(typeof x.title==='string'&&x.title.trim().length>0&&[...x.title].length<=160,'Invalid issue title');
    guard(Array.isArray(x.labels)&&x.labels.length<=30&&x.labels.every(t=>typeof t==='string'&&[...t].length<=80),'Invalid issue labels');
    guard(valid(x.created)&&valid(x.updated)&&(x.due===null||valid(x.due)),'Invalid issue date');
    guard(Number.isSafeInteger(x.comments)&&x.comments>=0,'Invalid comment count');
  }
  return ids;
}
function demo(alarm=false,italian=false){
  const asOf='2026-12-28';
  const lines=[
    [627,'Restore missing apartment numbers','Ripristinare i numeri degli interni','P0','90m',0,6],
    [626,'Fix the keyboard trap at checkout','Correggere il blocco della tastiera','priority:high','2h',1,5],
    [621,'Teach the kiosk accented names','Accettare gli accenti al chiosco','bug','3h',2,9],
    [612,'Print one total per delivery route','Stampare un totale per ogni percorso','priority:high','2h',3,4],
    [604,'Export the stock report','Esportare il report di magazzino','report','1h',4,2],
    [594,'Make it snow at checkout','Far nevicare alla cassa','nice to have','150m',null,8],
    [591,'Knit a scarf for the receipt printer','Fare una sciarpa alla stampante','nice to have','3h',null,3],
    [582,'Correct the reindeer size chart','Correggere la tabella taglie delle renne','bug','2h',null,1]
  ];
  if(alarm)lines.unshift([628,'Rescue the pickup QR codes','Rimettere in funzione i codici QR','P0','150m',1,2]);
  return {repository:'snow-day/parcel-shop',asOf,truncated:false,items:lines.map(([id,en,it,label,time,by,msg])=>({
    id,title:italian?it:en,labels:[label,'est:'+time],comments:msg,
    created:date(asOf,-Math.min(20,628-id)),updated:date(asOf),due:by===null?null:date(asOf,by)
  }))};
}
function policy(board,p={}){
  const ids=check(board);
  guard(p!==null&&typeof p==='object'&&!Array.isArray(p),'Expected a policy object');
  const days=p.days===undefined?[4,6,4,4,0]:p.days;
  guard(p.edits===undefined||(typeof p.edits==='object'&&p.edits!==null&&!Array.isArray(p.edits)),'Edits must be an object');
  guard(Array.isArray(days)&&days.length===5&&days.every(v=>integer(v,0,16)),'Supply 5 capacities in half-hours, 0 to 16');
  function chosen(a=[]){
    guard(Array.isArray(a)&&a.every(n=>ids.has(n)),'Unknown issue number');
    return [...new Set(a)].sort((a,b)=>a-b);
  }
  const pins=chosen(p.pins),skip=chosen(p.skip);
  for(const k of pins)guard(!skip.includes(k),'An issue cannot be pinned and dropped');
  const edits={};
  for(const [k,v] of Object.entries(p.edits||{})){
    guard(/^[1-9]\d*$/.test(k)&&ids.has(+k)&&integer(v,1,160),'Invalid estimate override');
    edits[k]=v;
  }
  const reserve=p.reserve===undefined?0:p.reserve;
  guard([0,10,25,50].includes(reserve),'Unsupported contingency');
  return {days:days.slice(),pins,skip,edits,reserve};
}
function estimate(tags){
  const explicit=[],sizes=[];
  for(const s of tags){
    let m=s.match(/^(?:time|estimate|est)\s*[:=]\s*(\d{1,4}(?:\.\d{1,2})?)\s*(m|min|h|hr|hours?)$/);
    if(m&&+m[1]>0){
      const minutes=+m[1]*(m[2].startsWith('h')?60:1);
      explicit.push(cap(Math.ceil(minutes/30),1,100000));
    }
    m=s.match(/^(?:size|effort)\s*[:=]\s*(xs|s|m|l|xl|xxl)$/);
    if(m)sizes.push(({xs:1,s:2,m:4,l:8,xl:16,xxl:32})[m[1]]);
  }
  if(explicit.length)return [Math.max(...explicit),'label'];
  if(sizes.length)return [Math.max(...sizes),'size'];
  if(tags.some(t=>/^(documentation|docs|typo)$/.test(t)))return [2,'guess'];
  if(tags.some(t=>/^(feature|enhancement|epic)$/.test(t)))return [6,'guess'];
  return [4,'guess'];
}
function tasks(board,p){
  const dates=p.days.map((_,i)=>date(board.asOf,i));
  const ceilings=p.days.map((_,i)=>add(p.days.slice(0,i+1)));
  return board.items.map(x=>{
    const tags=x.labels.map(s=>s.trim().toLowerCase());
    const [est,origin]=estimate(tags);
    const critical=tags.some(s=>/^(?:p0|urgent|blocker|critical|priority:\s*(?:critical|urgent|p0))$/.test(s));
    const high=tags.some(s=>/^(?:p1|bug|high|priority:\s*(?:high|p1))$/.test(s));
    const low=tags.some(s=>/^(?:p3|nice to have|low|priority:\s*low)$/.test(s));
    const level=critical?3:high?2:low?0:1;
    const early=x.due&&x.due<dates[0];
    const by=x.due?cap(Math.round((Date.parse(x.due)-Date.parse(dates[0]))/86400000),0,4):4;
    const age=cap(Math.floor((Date.parse(board.fetched||board.asOf)-Date.parse(x.created))/86400000),0,180);
    const value=[2,8,15,20][level]+(x.due&&x.due<=dates[4]?14-2*by:0)+Math.min(3,Math.floor(age/14))+Math.min(2,Math.floor(x.comments/5));
    const base=p.edits[x.id]||est;
    return {...x,by,limit:ceilings[by],late:!!early,level,critical,value,base,
      cost:Math.ceil(base*(100+p.reserve)/100),basis:p.edits[x.id]?'edit':origin,
      pin:p.pins.includes(x.id),skip:p.skip.includes(x.id)};
  }).sort((a,b)=>a.by-b.by||a.id-b.id);
}
function rank(entry,alt){
  if(!alt)return 1;
  return entry.pins-alt.pins||entry.critical-alt.critical||entry.value-alt.value||alt.used-entry.used;
}
function solve(all,capacity,must=null){
  // Earliest deadline order is sufficient because all work is available
  // immediately, there are no dependencies and every slot is interchangeable.
  let dp=Array(capacity+1).fill(null);
  dp[0]={pins:0,critical:0,value:0,used:0,ids:[]};
  let seen=must===null;
  for(const t of all){
    if(t.skip)continue;
    const force=t.id===must;
    if(force)seen=true;
    const next=force?Array(capacity+1).fill(null):dp.slice();
    for(let b=0;b+t.cost<=t.limit;b++){
      const v=dp[b]; if(!v)continue;
      const option={pins:v.pins+Number(t.pin),critical:v.critical+Number(t.critical),
        value:v.value+t.value,used:b+t.cost,ids:v.ids.concat(t.id)};
      if(rank(option,next[option.used])>0)next[option.used]=option;
    }
    dp=next;
  }
  if(!seen)return null;
  let best=null;
  for(const item of dp)if(item&&rank(item,best)>0)best=item;
  return best;
}
function fit(board,config={}){
  const settings=policy(board,config),all=tasks(board,settings);
  const capacity=add(settings.days);
  const best=solve(all,capacity);
  const chosen=all.filter(t=>best.ids.includes(t.id));
  const later=all.filter(t=>!best.ids.includes(t.id)&&!t.skip).sort((a,b)=>Number(b.pin)-Number(a.pin)||b.level-a.level||a.by-b.by||a.id-b.id);
  const skipped=all.filter(t=>t.skip),active=all.filter(t=>!t.skip);
  const need=add(active.map(t=>t.cost));
  const timeline=settings.days.map((n,i)=>({day:date(board.asOf,i),slots:n,used:0,blocks:[]}));
  let d=0;
  for(const t of chosen){
    let rest=t.cost;
    while(rest){
      while(d<timeline.length&&timeline[d].slots===timeline[d].used)d++;
      guard(d<=t.by,'A deadline was violated');
      const w=timeline[d],duration=Math.min(rest,w.slots-w.used);
      w.blocks.push({id:t.id,start:w.used,end:w.used+duration});w.used+=duration;rest-=duration;
    }
  }
  let worst=0,pressure=-1;
  for(let i=0;i<5;i++){
    const gap=add(active.filter(t=>t.by<=i).map(t=>t.cost))-add(settings.days.slice(0,i+1));
    if(gap>worst){worst=gap;pressure=i}
  }
  return {repository:board.repository,asOf:board.asOf,truncated:board.truncated,
    settings,all,chosen,later,skipped,need,capacity,used:best.used,protected:best.pins,
    score:{critical:best.critical,points:best.value},timeline,worst,pressure};
}
function costOf(plan,id){
  const target=plan.later.find(t=>t.id===id);
  if(!target)return null;
  const alt=solve(plan.all,plan.capacity,id);
  if(!alt)return {feasible:false,short:Math.max(0,target.cost-target.limit),by:target.by};
  const removed=plan.chosen.filter(t=>!alt.ids.includes(t.id)).map(t=>t.id);
  const added=plan.later.filter(t=>alt.ids.includes(t.id)).map(t=>t.id);
  return {feasible:true,removed,added,used:alt.used,
    missingPins:plan.protected-alt.pins,missingUrgent:plan.score.critical-alt.critical,delta:alt.value-plan.score.points};
}
function change(oldPlan,newPlan){
  guard(oldPlan.repository===newPlan.repository,'Changes require the same repository');
  const ids=x=>x.map(t=>t.id);
  function fresh(a,b){const s=new Set(ids(b));return ids(a).filter(x=>!s.has(x))}
  return {in:fresh(newPlan.chosen,oldPlan.chosen),out:fresh(oldPlan.chosen,newPlan.chosen),
    arrived:fresh(newPlan.all,oldPlan.all),gone:fresh(oldPlan.all,newPlan.all),
    delta:newPlan.used-oldPlan.used};
}
function duration(n,it=false){
  return n%2===0?n/2+' h':(n===1?'30 min':Math.floor(n/2)+' h 30');
}
function clock(n){return pad(9+Math.floor(n/2))+':'+(n%2?'30':'00')}
function clean(s){return String(s).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()}
function summary(plan,it=false){
  const f=n=>duration(n,it),L=(a,b)=>it?b:a;
  const a=['OVERKNIT  /  '+plan.repository,'',plan.asOf+' – '+plan.timeline[4].day,
    plan.repository==='local/my-week'?L('A draft for your own list. No messages sent.','Bozza per la tua lista. Nessun messaggio inviato.'):L('A plan for the open issues in this snapshot. No messages sent.','Piano per le richieste aperte nella copia locale. Nessun messaggio inviato.'),
    L('Scheduled ','In programma ')+f(plan.used)+L(' of ',' su ')+f(plan.capacity),
    L('Requested ','Richieste ')+f(plan.need)+'   ·   '+L('Deferred ','Rinviate ')+f(plan.need-plan.used)];
  if(plan.truncated)a.push(L('Partial board. More records may exist.','Elenco parziale. Potrebbero esserci altre richieste.'));
  const find=id=>plan.all.find(t=>t.id===id);
  for(const day of plan.timeline){
    a.push('',day.day+'   '+(day.slots?f(day.used)+' / '+f(day.slots):L('Day off','Giorno libero')));
    for(const b of day.blocks)a.push(clock(b.start)+'–'+clock(b.end)+'   #'+b.id+'  '+clean(find(b.id).title));
  }
  a.push('',L('DEFERRED  /  Suggested text for review','RINVIATE  /  Testi suggeriti da rivedere'));
  if(!plan.later.length)a.push(L('No deferrals.','Nessun rinvio.'));
  for(const t of plan.later){
    const c=costOf(plan,t.id);
    a.push('',(t.pin?L('Unmet pin · ','Priorità non soddisfatta · '):'')+'#'+t.id+'  '+clean(t.title)+'  ·  '+f(t.cost));
    if(!c.feasible)a.push(L('Needs another ','Mancano ')+f(c.short)+L(' by ',' entro il ')+plan.timeline[t.by].day+'.');
    else a.push(L('Including it would displace ','Includerla farebbe uscire ')+c.removed.map(x=>'#'+x).join(', ')+'.');
    a.push(L('I cannot fit #'+t.id+' into the current plan. Could we agree on a new date or reduce the scope?',
             'Non riesco a inserire #'+t.id+' nel piano attuale. Possiamo concordare una nuova data o ridurre il lavoro?'));
  }
  if(plan.skipped.length)a.push('',L('Manually excluded ','Escluse manualmente ')+plan.skipped.map(t=>'#'+t.id).join(', '));
  if(plan.all.some(t=>t.late))a.push('',L('Already overdue. Day one is a recovery target for ','Già scadute. Obiettivo di recupero nel primo giorno per ')+plan.all.filter(t=>t.late).map(t=>'#'+t.id).join(', '));
  a.push('',L('Times are local, starting at 09:00. Estimates require review.','Orari locali dalle 09:00. Le stime vanno verificate.'));
  return a.join('\n')+'\n';
}
function calendar(plan,stamp=new Date()){
  // RFC 5545 floating local times. No organizer, attendees, URLs or alarms.
  const esc=s=>clean(s).replace(/[\\;,]/g,'\\$&');
  const encoder=new TextEncoder();
  const fold=s=>{
    let out='',length=0;
    for(const c of s){
      const size=encoder.encode(c).length;
      if(length+size>75){out+='\r\n ';length=1}
      out+=c;length+=size;
    }
    return out;
  };
  guard(plan.used>0,'An empty plan has no events');
  const a=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Overknit//Fitting Room 1.0//EN','CALSCALE:GREGORIAN'];
  const now=stamp.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
  for(const day of plan.timeline){
    const time=n=>day.day.replaceAll('-','')+'T'+clock(n).replace(':','')+'00';
    for(const b of day.blocks){
      const t=plan.all.find(q=>q.id===b.id);
      a.push('BEGIN:VEVENT','UID:ok-'+plan.repository.replace('/','_')+'-'+b.id+'-'+day.day+'@overknit.invalid',
        'DTSTAMP:'+now,'DTSTART:'+time(b.start),'DTEND:'+time(b.end),'SUMMARY:#'+b.id+' '+esc(t.title),
        'DESCRIPTION:Local focus block for '+esc(plan.repository)+' task '+b.id,
        'CLASS:PRIVATE','STATUS:TENTATIVE','END:VEVENT');
    }
  }
  a.push('END:VCALENDAR');
  return a.map(fold).join('\r\n')+'\r\n';
}
return {fit,policy,check,demo,change,costOf,calendar,summary,clock,duration,date,clean};
});
