/* A local fitting room. Data lives in the current document only. */
(function(host){
'use strict';
const h=host.Overknit, el=id=>document.getElementById(id);
function tomorrow(now=new Date()){
  return h.date(new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())).toISOString().slice(0,10),1);
}
function open(ctx,accept){
 const dialog=el('week'),local=ctx.allowList,prior=ctx.custom,lang=ctx.it?'it-IT':'en-GB';
 const l=(en,it)=>ctx.it?it:en;
 const label=(d,full=false)=>new Date(d+'T12:00Z').toLocaleDateString(lang,{weekday:full?'long':'short',day:'numeric',month:full?'long':'short',timeZone:'UTC'}).replace(/\./g,'');
 const safeFirst=tomorrow(),latest=h.date(safeFirst,365);
 const old=ctx.board.asOf,initial=old>=safeFirst&&old<=latest?old:safeFirst;
 const source=prior?ctx.board.items:[];
 const slots=(prior||!local?ctx.policy.days:[4,6,4,4,0]).slice();
 const free=slots.map(n=>!n);
 const mk=(type,name='',text='')=>{const x=document.createElement(type);x.className=name;x.textContent=text;return x};
 const button=(name,title,css='')=>{const x=mk('button',css,title);x.type='button';x.id=name;return x};
 const option=(value,text)=>{const a=mk('option','',text);a.value=value;return a};
 const aria=(b,n)=>b.setAttribute('aria-label',n);
 const box=mk('div','measure'),top=mk('div','measureTop');
 const close=button('weekClose','×','round');
 aria(close,l('Cancel changes','Annulla modifiche'));
 close.onclick=()=>dialog.close();
 const head=mk('h2','',local?l('Your own five days','I tuoi cinque giorni'):l('Move the start date','Sposta la data iniziale'));
 head.id='weekHeading';
 top.append(mk('div','mono',l('Overknit  /  Fitting room','Overknit  /  Su misura')),head,close);
 const hint=mk('p','measureHint',local?l('Add tasks, set a time estimate and pick days off. Your list stays in this tab.','Aggiungi le attività, stima i tempi e scegli i giorni liberi. La lista rimane in questa scheda.'):l('Plan ahead from the same saved issues. Their original due dates stay fixed.','Pianifica con la stessa copia delle attività. Le scadenze originali non cambiano.'));
 top.append(hint);
 const calendar=mk('div','measureCal');
 const dateLbl=mk('label','',l('First day','Primo giorno'));
 const date=mk('input');date.id='myStart';date.type='date';date.required=true;date.min=safeFirst;date.max=latest;date.value=initial;
 dateLbl.append(date);
 const time=mk('p','',l('Blocks start at 09:00 local time. Choose tomorrow or later.','I blocchi iniziano alle 09:00 locali. Puoi partire da domani.'));
 calendar.append(dateLbl,time);
 const field=mk('fieldset','daysOff');
 field.append(mk('legend','',l('Keep these days free','Giorni da tenere liberi')));
 const toggles=mk('div','dayChoices');field.append(toggles);
 const list=mk('div','measureRows'),tools=mk('div','measureTools'),choices=mk('div','measureChooser');
 const subtitle=mk('h3','',l('Your tasks','Le tue attività'));
 const sample=button('myExample',l('Fill with a sample','Carica esempio'),'smallLink');
 const clear=button('myClear',l('Clear list','Svuota lista'),'smallLink');
 const add=button('myAdd',l('+ Add a task','+ Aggiungi attività'),'chip');
 const stripe=mk('div','measureAppend'),nextRows=button('myMore','','smallLink');stripe.append(add,nextRows);
 const preview=mk('div','measurePreview');preview.id='myStats';preview.setAttribute('role','status');
 const issue=mk('p','formError');issue.id='myError';issue.setAttribute('role','alert');
 const go=button('myApply',local?l('Try on my week','Prova il mio maglione'):l('Replan these days','Ricalcola il piano'),'action');
 const end=mk('div','measureEnd');
 const help=mk('p','measureHint',l('Adjust daily hours and priorities in the plan. Reloading clears your changes.','Nel piano puoi regolare orari e priorità. Ricaricando la pagina perdi le modifiche.'));
 choices.append(sample,clear);
 tools.append(subtitle,choices);
 end.append(preview,go);
 box.append(top,calendar,field);
 if(local)box.append(tools,list,stripe);
 box.append(help,issue,end);
 dialog.replaceChildren(box);
 dialog.onclose=()=>{dialog.replaceChildren();dialog.onclose=null};
 let next=source.reduce((n,x)=>Math.max(n,x.id+1),1),rows=[];
 function goodDate(){return date.validity.valid&&date.value>=safeFirst&&date.value<=latest}
 function dates(){return Array.from({length:5},(_,i)=>h.date(goodDate()?date.value:initial,i))}
 function rebuild(){
   const w=dates();
   toggles.replaceChildren(...w.map((d,i)=>{
     const x=button('freeDay'+i,'','checkDay');
     x.append(mk('span','',label(d).split(' ')[0]),mk('b','',String(Number(d.slice(-2)))),mk('small','',free[i]?l('Off','Libero'):l('Work','Lavoro')));
     aria(x,l('Day off, ','Giorno libero, ')+label(d,true));
     x.setAttribute('aria-pressed',String(free[i]));
     x.onclick=()=>{free[i]=!free[i];rebuild();el('freeDay'+i).focus({preventScroll:true})};
     return x;
   }));
   for(const r of rows){
      const by=r.when.value||'';
      r.when.replaceChildren(option('',l('No deadline','Nessuna data')),...w.map((d,i)=>option(String(i),label(d))));
      r.when.value=by;
   }
   refresh();
 }
 function cleaned(r){return h.clean(r.name.value)}
 function material(){
   const ds=dates(),items=rows.filter(cleaned).map(r=>({
     id:r.id,title:cleaned(r),created:ds[0],updated:ds[0],due:r.when.value===''?null:ds[+r.when.value],
     labels:['est:'+(+r.duration.value*30)+'m'],comments:0
   }));
   const days=slots.map((s,i)=>free[i]?0:s||4);
   const b=local?{asOf:ds[0],repository:'local/my-week',truncated:false,items}:{...ctx.board,asOf:ds[0]};
   const ids=new Set(items.map(x=>x.id)),cfg=ctx.policy;
   const p=local?{days,skip:prior?cfg.skip.filter(n=>ids.has(n)):[],pins:prior?cfg.pins.filter(n=>ids.has(n)):[],reserve:prior?cfg.reserve:0}:{...cfg,days};
   return [b,h.policy(b,p)];
 }
 function scrollHint(){
   const overflow=list.scrollHeight-list.clientHeight>2;
   const nearEnd=list.scrollHeight-list.clientHeight-list.scrollTop<4;
   nextRows.hidden=!overflow;
   nextRows.textContent=nearEnd?l('Back to first ↑','Torna su ↑'):l('More tasks ↓','Scorri la lista ↓');
 }
 list.onscroll=scrollHint;
 nextRows.onclick=()=>{
   const atBottom=list.scrollHeight-list.clientHeight-list.scrollTop<4;
   list.scrollTop=atBottom?0:list.scrollTop+Math.max(1,list.clientHeight-48);scrollHint();
 };
 function refresh(){
   subtitle.textContent=l('Your tasks','Le tue attività')+(rows.length>1?' · '+rows.length:'');
   scrollHint();
   add.disabled=rows.length>=100;
   clear.hidden=!rows.some(cleaned);
   sample.hidden=!clear.hidden;
   issue.textContent='';
   const [b,p]=material(),out=h.fit(b,p),hr=n=>String(n/2).replace('.',ctx.it?',':'.')+' h';
   const text=l('Planned ','In piano ')+hr(out.used)+l(' of ',' su ')+hr(out.need)+l(' requested',' richieste');
   preview.textContent=local&&!b.items.length?l('One task is enough to start.','Basta una sola attività.'):text+'  ·  '+out.later.length+l(' later',out.later.length===1?' rinviata':' rinviate');
   if(!goodDate())issue.textContent=l('Select a valid first day within the next year.','Scegli una data valida entro il prossimo anno.');
   go.disabled=!goodDate()||(local&&!b.items.length);
 }
 function push(title='',cost=2,deadline='',id=next++){
    if(rows.length>=100)return;
    const slot=mk('div','taskLine'),name=mk('input'),duration=mk('select'),when=mk('select'),del=button('myDrop'+id,'×','discard');
    const serial=' #'+id;
    name.className='myTask';name.type='text';name.maxLength=140;name.autocomplete='off';name.spellcheck=false;name.value=title;
    name.placeholder=l('Task name','Nome attività');aria(name,l('Task','Attività')+serial);
    aria(duration,l('Time estimate','Durata')+serial);aria(when,l('Finish by','Scadenza')+serial);
    aria(del,l('Remove task','Elimina attività')+serial);
    const values=Array.from({length:16},(_,i)=>i+1).concat([20,24,32,40,48,64,80,120,160]);
    if(!values.includes(cost))values.push(cost);
    for(const n of values.sort((a,b)=>a-b))duration.append(option(n,h.duration(n,ctx.it)));
    duration.value=String(cost);
    when.append(option(deadline,''));
    const r={id,name,duration,when,slot};rows.push(r);
    slot.append(name,duration,when,del);list.append(slot);
    del.onclick=()=>{
       const pos=rows.indexOf(r);
       rows.splice(pos,1);slot.remove();if(!rows.length)push();
       rebuild();rows[Math.min(pos,rows.length-1)].name.focus();
    };
    name.oninput=refresh;duration.onchange=refresh;when.onchange=refresh;
    name.onkeydown=e=>{
       if(e.key==='Enter'&&!e.isComposing){e.preventDefault();const n=rows.indexOf(r);if(n===rows.length-1&&cleaned(r)&&rows.length<100)push();rebuild();rows[Math.min(n+1,rows.length-1)].name.focus()}
    };
    return r;
 }
 date.oninput=rebuild;
 add.onclick=()=>{const r=push();rebuild();if(r)r.name.focus()};
 clear.onclick=()=>{list.replaceChildren();rows=[];push();rebuild();rows[0].name.focus()};
 sample.onclick=()=>{
   list.replaceChildren();rows=[];
   const tasks=[
     [l('Collect the train tickets','Ritirare i biglietti del treno'),1,0],
     [l('Finish the article','Finire l’articolo'),8,2],
     [l('Wrap six presents','Preparare sei pacchetti'),3,3],
     [l('Edit the photographs','Selezionare le fotografie'),6,''],
     [l('Buy ingredients for dinner','Fare la spesa per la cena'),2,1],
     [l('Write thank-you cards','Scrivere i biglietti di ringraziamento'),4,'']
   ];
   for(const a of tasks)push(...a);
   rebuild();list.firstElementChild.scrollIntoView({block:'nearest'});
 };
 go.onclick=()=>{
   if(!goodDate())return;
   const [b,p]=material();
   if(local&&!b.items.length)return;
   dialog.close();accept(b,p);
 };
 if(prior)for(const item of source){
   const task=ctx.plan.all.find(t=>t.id===item.id);
   push(task.title,task.base,task.due===null?'':task.by,task.id);
 }
 if(local&&!rows.length)push();
 rebuild();
 dialog.showModal();dialog.scrollTop=0;scrollHint();close.focus({preventScroll:true});
}
host.OverknitWeek={open,tomorrow};
})(window);
