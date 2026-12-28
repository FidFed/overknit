'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {parse,template,run}=require('./agent.cjs'),h=require('./plan');
async function tests(){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'overknit-'));
 const dir=v=>path.join(d,v);
 const get=v=>fs.readFileSync(dir(v),'utf8');
 try{
   for(const args of [[],['--demo'],['--sprite','u/a','--demo','--out','X'],['--demo','--policy','--out','X'],['--unknown'],['--demo','--out','X','--out','Y']])
     assert.throws(()=>parse(args));
   const demo=await run(['--demo','--out',dir('one')],{readBoard:()=>{throw new Error('Offline mode used the connector')}});
   assert.deepEqual(demo.selected,[627,626,612,582,604]);
   assert.equal(demo.source,'fictional');
   assert(get('one/focus.ics').startsWith('BEGIN:VCALENDAR'));
   assert(get('one/COMPLETE.txt').includes('index.html'));
   const html=get('one/index.html');
   assert.equal(html,template({mode:'demo'}));
   await assert.rejects(run(['--demo','--out',dir('one')]));
   assert.equal(html,get('one/index.html'));
   assert.equal((await run(['--demo','--rush','--out',dir('rush')])).totalScheduled,18);
   let count=0;
   const fake={readBoard:async ({repository})=>{
       count++;assert.equal(repository,'snow-day/parcel-shop');
       const x=h.demo();
       x.secret='OMIT-THIS';x.items[0].body='OMIT-THIS';
       x.items[0].title='</script><script>1</script>\nSocks';
       x.items[1].labels=['</script>','bug','<b>snow</b>','est:120m'];
       return x;
   }};
   fs.writeFileSync(dir('prefs.json'),JSON.stringify({pins:[621],edits:{621:3},reserve:10}));
   const withGateway=await run(['--sprite','snow-day/parcel-shop','--out',dir('two'),'--policy',dir('prefs.json')],fake);
   assert.equal(count,1);
   assert.equal(withGateway.source,'sprite-github');assert(withGateway.selected.includes(621));
   assert.deepEqual(withGateway,JSON.parse(get('two/decisions.json')));
   const snap=get('two/index.html');
   assert(!snap.includes('OMIT-THIS')&&!snap.includes('<script>1</script>'));
   assert.equal(snap.split('<script').length,6);
   const payload=JSON.parse(snap.split('type="application/json">')[1].split('</script>')[0]);
   assert(payload.board.items[0].title.includes('<script>1</script>'));
   assert.equal(payload.mode,'snapshot');
   assert.equal(payload.board.fetched,'2026-12-28');
   assert.equal(payload.board.asOf,'2026-12-29');
   const later=await run(['--sprite','snow-day/parcel-shop','--start','2027-01-03','--out',dir('later')],fake);
   assert.equal(later.asOf,'2027-01-03');
   assert.equal(later.fetched,'2026-12-28');
   assert(get('later/plan.txt').includes('Day one is a recovery target'));
   assert(!get('later/plan.txt').includes('Today is a recovery target'));
   assert(get('later/focus.ics').includes('DTSTART:20270103T090000'));
   assert.equal(later.schedule[4].day,'2027-01-07');
   for(const start of ['2025-02-29','2026-12-27','unknown','2026-13-01','2026-12-28T12:00Z'])
      await assert.rejects(run(['--sprite','snow-day/parcel-shop','--start',start,'--out',dir('bad')],fake));
   assert.throws(()=>parse(['--demo','--start','2026-12-30','--out',dir('bad')]));
   for(const days of [false,null,0,'',{},[4,null,0,0,0]])assert.throws(()=>h.policy(h.demo(),{days}));
   const empty={readBoard:async()=>({...h.demo(),items:[]})};
   await run(['--sprite','snow-day/parcel-shop','--out',dir('empty')],empty);
   assert(!fs.existsSync(dir('empty/focus.ics')));
   await assert.rejects(run(['--sprite','another/r','--out',dir('no')],empty));
   await assert.rejects(run(['--sprite','another/r','--out',dir('no')],{readBoard:async()=>{throw Error('offline test')}}));
   assert(!fs.existsSync(dir('no')));
   console.log('PASS CLI, no overwrites, simulated connector, empty board, file selection and inert data.');
 }finally{fs.rmSync(d,{recursive:true,force:true})}
}
tests().catch(e=>{console.error(e);process.exitCode=1});
