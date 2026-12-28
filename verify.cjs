'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const read=f=>fs.readFileSync(path.join(__dirname,f));
const hash=b=>createHash('sha256').update(b).digest('hex');
const rows=read('SHA256SUMS.txt').toString('utf8').trim().split(/\r?\n/);
const seen=new Set();
for(const row of rows){
 const m=/^([0-9a-f]{64})  ([a-zA-Z0-9._/-]+)$/.exec(row);
 assert(m && m[2].split('/').every(k=>k!==''&&k!=='.'&&k!=='..'));
 const [,digest,file]=m;
 assert(!seen.has(file));seen.add(file);assert.equal(hash(read(file)),digest,file);
}
assert.equal(read('index.html').toString('utf8'),require('./agent.cjs').template({mode:'demo'}));
for(const file of ['knit.js','gateway/gateway.cjs'])assert.equal(hash(read(file)),hash(read('trial/'+file)));
for(const root of ['.','./trial']){
 const plan=require(root+'/plan.js');
 const a=plan.fit(plan.demo()),b=plan.fit(plan.demo(true)),c=plan.fit(plan.demo(true),{pins:[621]});
 assert.deepEqual([a.need,a.capacity,a.used,a.chosen.length],[34,18,17,5]);
 assert.deepEqual(plan.change(a,b).in,[628]);
 assert.deepEqual(plan.change(a,b).out,[626]);
 assert.deepEqual(plan.change(b,c).out.sort(),[582,604]);
 assert.equal(plan.costOf(b,621).feasible,true);
 for(const p of [a,b,c])assert.equal(p.timeline[4].blocks.length,0);
}
console.log('Checked',seen.size,'file hashes, the static demo and both sample planners.');
for(const args of [['test-plan.cjs'],['test-agent.cjs'],['--test','gateway/gateway.test.cjs']]){
 execFileSync(process.execPath,args,{cwd:__dirname,stdio:'inherit',windowsHide:true});
}
console.log('Offline checks passed. No live connector was used by this test.');
