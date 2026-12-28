#!/usr/bin/env node
'use strict';
// Manual, single-run agent. It has no server, scheduler or deploy hook.
const fs=require('node:fs'),path=require('node:path');
const h=require('./plan.js');
function template(options){
 const load=n=>fs.readFileSync(path.join(__dirname,n),'utf8').trim();
 const content=load('page.html');
 if(!['demo','snapshot'].includes(options.mode))throw new Error('Unsupported source');
 const board=options.mode==='demo'?h.demo(!!options.alarm):options.board;
 const policy=h.policy(board,options.policy);
 const state={mode:options.mode,policy,alarm:!!options.alarm,fitted:!!options.fitted};
 if(options.mode==='snapshot')state.board=board;
 const parts={WEEK:load('week.js'),CSS:load('style.css'),APP:load('app.js'),PLAN:load('plan.js'),KNIT:load('knit.js'),
   JSON:JSON.stringify(state).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')};
 for(const k of Object.keys(parts))if(content.split('@@'+k+'@@').length!==2)throw new Error('Broken template');
 return content.replace(/@@(WEEK|CSS|APP|PLAN|KNIT|JSON)@@/g,(_,k)=>parts[k])+'\n';
}
function parse(args){
 let opts={};
 for(let i=0;i<args.length;i++){
   const flag=args[i];
   if(!/^--(?:demo|rush|sprite|start|out|policy|help)$/.test(flag))throw new Error('Unsupported option. Use --help.');
   const k=flag.slice(2);
   if(Object.hasOwn(opts,k))throw new Error('Duplicate option');
   if(['demo','rush','help'].includes(k))opts[k]=true;
   else if(!args[i+1]||args[i+1].startsWith('--'))throw new Error('Missing option value');
   else opts[k]=args[++i];
 }
 if(opts.help)return opts;
 if(opts.start&&(!opts.sprite||!/^20\d\d-\d\d-\d\d$/.test(opts.start)||!Number.isFinite(Date.parse(opts.start))||h.date(opts.start)!==opts.start))throw new Error('Use --start YYYY-MM-DD with --sprite only');
 if(Number(!!opts.demo)+Number(!!opts.sprite)!==1||!opts.out||(opts.sprite&&opts.rush))throw new Error('Choose exactly one source and an output path. Use --help.');
 return opts;
}
function packSnapshot(raw){
 // Strip all non-UI fields, even from a test connector.
 const {asOf,repository,truncated,items}=raw;
 const board={asOf,repository,truncated,items:items.map(x=>({
   id:x.id,title:h.clean(x.title),labels:x.labels.map(h.clean),created:x.created,updated:x.updated,due:x.due,comments:x.comments
 }))};
 h.check(board);return board;
}
async function run(args,adapter){
 const opts=parse(args);
 if(opts.help){
  console.log('Offline sample     node agent.cjs --demo [--rush] --out NEW_FOLDER\nOn a Sprite        node agent.cjs --sprite owner/public-repo --out NEW_FOLDER [--policy settings.json] [--start YYYY-MM-DD]\nOnly --sprite invokes the GitHub connector. No uploads or automatic publication.');
  return;
 }
 const dest=path.resolve(opts.out);
 if(fs.existsSync(dest))throw new Error('Choose a new folder. Existing files are never replaced.');
 let cfg={};
 if(opts.policy){
   if(fs.statSync(opts.policy).size>50000)throw new Error('Policy too large');
   cfg=JSON.parse(fs.readFileSync(opts.policy,'utf8'));
   if(!cfg||typeof cfg!=='object'||Array.isArray(cfg)||Object.keys(cfg).some(k=>!['days','edits','pins','skip','reserve'].includes(k)))throw new Error('Unknown policy key');
 }
 const standard=opts.demo?h.demo(!!opts.rush):null;
 let board=standard;
 if(opts.sprite){
   if(!adapter&&opts.start&&opts.start<new Date().toISOString().slice(0,10))throw new Error('Choose a future date');
   const {readBoard}=adapter||require('./gateway/gateway.cjs');
   board=packSnapshot(await readBoard({repository:opts.sprite}));
   board.fetched=board.asOf;
   if(opts.start&&opts.start<board.fetched)throw new Error('Choose a date on or after the read date');
   board.asOf=opts.start||h.date(board.fetched,1);
   if(board.repository.toLowerCase()!==opts.sprite.toLowerCase())throw new Error('Unmatched repository');
 }
 const policy=h.policy(board,cfg);
 const plan=h.fit(board,policy);
 const actions=plan.later.map(t=>({issue:t.id,ifForced:h.costOf(plan,t.id)}));
 const log={source:opts.demo?'fictional':'sprite-github',repository:board.repository,asOf:board.asOf,fetched:board.fetched,truncated:board.truncated,
   slotsInMinutes:30,days:policy.days,totalRequested:plan.need,totalScheduled:plan.used,
   selected:plan.chosen.map(x=>x.id),deferred:actions,excluded:plan.skipped.map(t=>t.id),schedule:plan.timeline};
 const files={'index.html':template({mode:opts.demo?'demo':'snapshot',alarm:opts.rush,policy,board}),
   'plan.txt':h.summary(plan),'decisions.json':JSON.stringify(log,null,2)+'\n'};
 if(plan.used)files['focus.ics']=h.calendar(plan);
 fs.mkdirSync(dest,{recursive:false,mode:0o700});
 for(const [k,v] of Object.entries(files))fs.writeFileSync(path.join(dest,k),v,{encoding:'utf8',mode:0o600,flag:'wx'});
 fs.writeFileSync(path.join(dest,'COMPLETE.txt'),'Overknit\n'+Object.keys(files).join('\n')+'\n',{flag:'wx',mode:0o600});
 console.log((standard?'Fictional snapshot':'GitHub snapshot')+' · '+plan.all.length+' issues · '+plan.chosen.length+' fitted · '+plan.later.length+' deferred · '+h.duration(plan.used)+' planned.');
 if(plan.truncated)console.log('Partial board. More open issues may exist.');
 console.log('Saved locally. Inspect index.html before sharing. Nothing has been posted.');
 return log;
}
if(require.main===module)run(process.argv.slice(2)).catch(err=>{
 const actual=err.name==='BoardReadError';
 console.error(actual?err.code+' — '+err.message:'Could not create a plan. Check the source, policy and destination. Use --help for syntax.');
 process.exitCode=1;
});
module.exports={run,template,parse,packSnapshot};
