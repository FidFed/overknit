'use strict';
const h=require('./plan.js'),assert=require('node:assert/strict');
const d=h.demo(),base=h.fit(d),s=h.fit(h.demo(true));
assert.deepEqual([base.need,base.capacity,base.used,base.chosen.length,base.later.length],[34,18,17,5,3]);
assert.deepEqual(h.change(base,s),{in:[628],out:[626],arrived:[628],gone:[],delta:1});
assert.deepEqual(h.costOf(base,621).removed,[582,604]);
assert.deepEqual(h.fit(d,{days:[0,0,0,0,0]}).used,0);
assert.throws(()=>h.calendar(h.fit(d,{days:[0,0,0,0,0]})));
assert.equal(h.fit({...d,items:[]}).later.length,0);
assert.deepEqual(h.fit({...d,items:d.items.slice().reverse()}),base);
assert.equal(h.fit(d,{edits:{621:3}}).all.find(t=>t.id===621).basis,'edit');
for(let input of [{pins:[8]},{edits:{621:-1}},{days:[1,1,1,2.1,3]},{reserve:40},{pins:[627],skip:[627]},{skip:[627],pins:'a'}])
 assert.throws(()=>h.fit(d,input));
assert.throws(()=>h.fit({...d,items:d.items.concat(d.items)}));
assert.throws(()=>h.fit({...d,asOf:'2025-02-29'}));
assert.equal(h.date("2024-02-28",1),"2024-02-29");
assert.equal(h.date("2026-12-30",2),"2027-01-01");
const g={...d,items:[{...d.items[0],title:'Z\r\nBEGIN:VALARM\u202e,\\;🪡'.repeat(6),due:'2026-12-21',labels:['est:2h','est:50m']}]};
const z=h.fit(g);
assert(z.all[0].late&&z.all[0].cost===4);
const ics=h.calendar(z,new Date(Date.UTC(2026,11,26,10,5,2)));
for(const l of ics.split('\r\n'))assert(Buffer.byteLength(l,'utf8')<=75);
assert(!ics.includes('\u202e')&&!ics.includes('\r\nBEGIN:VALARM'));
assert(ics.includes('DTSTART:20261228T090000')&&ics.includes('DTEND:20261228T110000'));
assert(ics.includes('DTSTAMP:20261226T100502Z'));
assert(ics.includes('\\,\\\\\\;'));
assert(ics.endsWith('END:VCALENDAR\r\n')&&!ics.includes('ATTENDEE'));
assert.equal(h.fit({...d,items:[{...d.items[0],labels:['size:S']}]}).all[0].cost,2);
assert.equal(h.fit({...d,items:[{...d.items[0],labels:['est:45m']}]}).all[0].cost,2);
assert.equal(h.fit({...d,items:[{...d.items[0],labels:['bug']}]}).all[0].basis,'guess');
assert.equal(h.fit({...d,items:[{...d.items[0],labels:['est:9999h']}]}).used,0);
let seed=28012027;
const r=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>6)%n;
const value=t=>Number(t.pin)*1000000+Number(t.critical)*10000+t.value;
function brute(p){
  // Enumerate subsets in input order. Place each day's work backwards
  // into the latest available slots, independently of planner ordering.
  const tasks=p.all.slice().reverse();
  const best=new Map([[0,-1]]);
  for(let m=0;m<2**tasks.length;m++){
    const use=p.settings.days.slice();
    let score=0,ok=true,used=0,ids=[0];
    for(let i=0;i<tasks.length;i++)if(m&(1<<i)){
      const t=tasks[i];
      if(t.skip){ok=false;break}
      let left=t.cost;
      for(let j=t.by;j>=0&&left>0;j--){
        const n=Math.min(left,use[j]);use[j]-=n;left-=n;
      }
      if(left){ok=false;break}
      score+=value(t);ids.push(t.id);used+=t.cost;
    }
    if(ok)for(let k of ids)best.set(k,Math.max(score*100-used,best.get(k)??-1));
  }
  return best;
}
let swaps=0,plans=0;
for(let i=0;i<3500;i++){
  const n=1+r(10);
  const items=Array.from({length:n},(_,j)=>({
    id:j+1,title:'T '+j,labels:[['critical','high','bug','nice to have','docs','other'][r(6)],'est:'+(r(9)+1)*30+'m'],
    created:h.date(d.asOf,-r(150)),updated:d.asOf,due:r(4)?h.date(d.asOf,r(9)-2):null,comments:r(20)
  }));
  const days=Array.from({length:5},()=>r(8));
  let pins=items.filter(()=>!r(4)).map(x=>x.id);
  let skip=items.filter(t=>!pins.includes(t.id)&&!r(6)).map(x=>x.id);
  const config={days,pins,skip,reserve:[0,10,25,50][r(4)]};
  const b={...d,items};
  const p=h.fit(b,config),best=brute(p);
  assert.equal(p.chosen.reduce((v,t)=>v+value(t),0)*100-p.used,best.get(0));
  const counts=new Map();
  p.timeline.forEach((day,j)=>{
    assert(day.used<=days[j]);
    let cursor=0;
    for(const block of day.blocks){
      assert.equal(block.start,cursor);
      assert(block.end>block.start);
      assert(p.chosen.some(t=>t.by>=j&&t.id===block.id));
      counts.set(block.id,(counts.get(block.id)||0)+block.end-block.start);cursor=block.end;
    }
    assert.equal(cursor,day.used);
  });
  assert.equal(counts.size,p.chosen.length);
  for(const t of p.chosen)assert.equal(counts.get(t.id),t.cost);
  assert.equal(p.used,[...counts.values()].reduce((a,b)=>a+b,0));
  assert.equal(p.worst>0,p.later.length>0);
  for(const t of p.later){
    const c=h.costOf(p,t.id);
    assert.equal(c.feasible,best.has(t.id));swaps++;
    if(!c.feasible){assert(c.short>0);continue}
    const selected=p.chosen.filter(q=>!c.removed.includes(q.id)).concat(p.later.filter(q=>c.added.includes(q.id)));
    assert(selected.some(q=>q.id===t.id)&&c.removed.length>0);
    assert.equal(selected.reduce((v,x)=>v+100*value(x)-x.cost,0),best.get(t.id));
  }
  plans++;
}
const large=h.fit({...d,truncated:true,items:Array.from({length:100},(_,i)=>({...d.items[i%8],id:i+1}))});
assert(large.truncated&&large.all.length===100);
assert(h.summary(large).includes('Partial board'));
console.log('PASS',plans,'optimal plans,',swaps,'forced substitutions. Calendar, dates, validation, injective ids and 100 requests OK.');
