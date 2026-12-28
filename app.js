/* Offline viewer. Never connects to GitHub. All actions are local. */
(function(){
'use strict';
const h=window.Overknit, k=window.Knit,$=id=>document.getElementById(id);
const input=JSON.parse($('data').textContent),demo=input.mode==='demo';
let it=location.hash==='#it',alarm=!!input.alarm,tidy=!!input.fitted,filter='all',focus=0,latest='',msgTimer=null;
const l=(en,ita)=>it?ita:en;
let localList=null,shifted=null;
const getBoard=()=>demo?(localList||h.demo(alarm,it)):(shifted||input.board);
let board=getBoard(),p=h.policy(board,input.policy||{}),plan=h.fit(board,p);
const str=x=>h.clean(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const dayFmt=(s,o)=>new Date(s+'T12:00:00Z').toLocaleDateString(l('en-GB','it-IT'),{...o,timeZone:'UTC'}).replace(/\./g,'');
const short=s=>dayFmt(s,{day:'numeric',month:'short'});
const wd=s=>dayFmt(s,{weekday:'short'});
const hrs=n=>String(n/2).replace('.',it?',':'.')+' h';
const color=id=>k.color[k.decor[id%8]];
const sum=a=>a.reduce((r,x)=>r+x,0);
function message(text){
  clearTimeout(msgTimer);$('live').textContent=text;
  msgTimer=setTimeout(()=>$('live').textContent='',3700);
}
function download(file,data,type){
  const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
  a.href=u;a.download=file;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),4000);
}
function goTo(el){el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
function move(id){focus=id;filter='all';rows();const e=$('task'+id);if(e){e.tabIndex=-1;e.focus({preventScroll:true});goTo(e)}}
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a};
const canvas=$('sweater'),pen=canvas.getContext('2d',{alpha:true});
let lastKey='',lastOptions=null,frame=0,lastPaint;
function paint(opts){
  pen.setTransform(2,0,0,2,0,0);pen.clearRect(0,0,k.W,k.H);
  k.render(pen,make,opts);lastPaint=opts;
}
function finishAnimation(){
  if(frame){cancelAnimationFrame(frame);frame=0;paint(lastOptions)}
}
function jumper(){
  const n=tidy?plan.used:plan.need;
  const r=tidy?0:Math.min(1,plan.worst/16);
  const patches=[];
  for(const x of (tidy?plan.chosen:plan.all.filter(t=>!t.skip)))for(let i=0;i<Math.min(80,x.cost);i++)patches.push(x.id);
  const label=n>1998?'999+':n/2+'H';
  canvas.setAttribute('aria-label',l('A knitted cat sweater showing '+hrs(n)+'. '+(r?'The sleeves reach past the hem.':'The cuffs are short.'),'Un maglione con gatto e '+hrs(n)+' ricamate. '+(r?'Le maniche sono troppo lunghe.':'I polsini sono corti.')));
  const key=JSON.stringify([label,r,patches]);
  if(lastKey===key)return;
  const animate=lastKey&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  lastOptions={label,r,patches};lastKey=key;
  if(frame){cancelAnimationFrame(frame);frame=0}
  const past=lastPaint;
  if(animate&&past&&Math.abs(past.r-r)>.1){
     const t0=performance.now();
     const tick=t=>{
       const q=Math.max(0,Math.min(1,(t-t0)/640)),f=q*q*(3-2*q);
       if(q>=1){paint(lastOptions);frame=0;return}
       paint({...f<.45?past:lastOptions,r:past.r*(1-f)+r*f});
       frame=requestAnimationFrame(tick);
     };
     frame=requestAnimationFrame(tick);
  }else paint(lastOptions);
}
function intro(){
 const {capacity,used,need,chosen,later,settings,truncated,timeline}=plan;
 const missing=plan.all.filter(t=>t.pin&&!chosen.some(x=>x.id===t.id)).length;
 const free=timeline.filter(t=>!t.slots),last=timeline.at(-1),end=last.day;
 document.documentElement.lang=l('en','it');
 document.title=l('Overknit · A five-day planner','Overknit · Cinque giorni su misura');
 const text={
   brandline:localList?l('Five days, tailored to you.','Cinque giorni su misura.'):l('Five days of GitHub issues, tailored.','Cinque giorni di lavoro su misura.'),
   info:l('How it works','Come funziona'),lang:l('IT','EN'),
   myWeek:demo?(localList?l('Edit list','Modifica lista'):l('My list','La mia lista')):l('Set dates','Date'),
   origin:localList?l('My own list · 5 days','La mia lista · 5 giorni'):demo?l('Sample board · 5 days','Esempio · 5 giorni'):l('Saved GitHub snapshot','Copia locale di GitHub'),
   before:l('Before','Prima'),after:l('Fitted','Su misura'),
   stub:l('Fitting slip ','Prova n. ')+(alarm?'02':'01'),
   period:short(board.asOf)+(board.asOf.slice(0,4)===end.slice(0,4)?'':' '+board.asOf.slice(0,4))+' – '+short(end)+' '+end.slice(0,4),
   viewJobs:l(localList?'Edit the tasks ↓':'Edit the issues ↓','Modifica le attività ↓'),reset:localList?l('Back to sample','Torna alla demo'):l('Reset','Ripristina'),
   heading:l('The five-day plan','Il piano dei cinque giorni'),
   repo:localList?l('My list · ','La mia lista · ')+board.items.length+l(board.items.length===1?' task':' tasks',' attività'):board.repository+'  ·  '+board.items.length+(board.items.length===1?l(' open issue',' richiesta aperta'):l(' open issues',' richieste aperte'))+(truncated?l(' · Partial',' · Parziale'):'')
 };
 for(const [id,t] of Object.entries(text))$(id).textContent=t;
 $('info').setAttribute('aria-label',text.info);
 $('before').setAttribute('aria-pressed',!tidy);$('after').setAttribute('aria-pressed',tidy);
 $('lang').setAttribute('aria-label',l('Switch to Italian','Passa all’inglese'));
 $('switch').setAttribute('aria-label',l('Sweater view','Vista del maglione'));
 $('close').setAttribute('aria-label',l('Close','Chiudi'));
 $('tagline').innerHTML=tidy?l('A week that <em>fits.</em>','Una settimana <em>su misura.</em>'):l('Your week is <em>showing.</em>','Si vede <em>quanto lavori.</em>');
 $('sweater').closest('.heroArt').classList.toggle('tidy',tidy);
 let head,detail;
 if(!tidy){
   head=need>capacity?hrs(need-capacity)+l(' over.',' di troppo.'):later.length?l('A date clashes.','Date in conflitto.'):l('Within budget.','C’è tempo.');
   detail=l((localList?'Each task':'Each issue')+' adds stitches. With '+hrs(capacity)+' available I can fit '+chosen.length+' of '+(chosen.length+later.length)+(localList?(chosen.length+later.length===1?' task':' tasks'):(chosen.length+later.length===1?' issue':' whole issues')), 'Ogni attività aggiunge punti al maglione. Con '+hrs(capacity)+' disponibili posso inserirne '+chosen.length+' su '+(chosen.length+later.length));
   if(!last.slots&&capacity)detail+=l(' and keep '+dayFmt(end,{weekday:'long'})+' off.', ' e lasciare libero '+dayFmt(end,{weekday:'long'})+'.');
   else detail+='.';
   if(!chosen.length&&!later.length)detail=l('Nothing left to schedule.','Nessuna attività da pianificare.');
 }else{
   head=missing?l('A pin won’t fit.','Una priorità resta fuori.'):!capacity?l('Time off.','In ferie.'):l(chosen.length+' in. '+later.length+' out.',chosen.length+' dentro. '+later.length+' fuori.');
   detail=latest||l('I’ve reserved '+hrs(used)+' of your '+hrs(capacity)+'. ','Ho riservato '+hrs(used)+' su '+hrs(capacity)+'. ');
   if(!latest)detail+=free.length?l('Time off stays protected.','I giorni liberi restano tali.'):l('Inspect the shifts below.','Controlla il piano qui sotto.');
 }
 if(missing)detail+=l(' Unmet pins · ',' Priorità inevase · ')+missing+'.';
 const stats=tidy?[[l('Scheduled','Pianificate'),used],[l('Deferred','Rinviate'),need-used],[l('Spare','Libere'),capacity-used]]:[[l('Requested','Richieste'),need],[l('Available','Disponibili'),capacity],[l('To defer','Da rinviare'),need-used]];
 $('metrics').className=tidy&&!missing||!tidy&&!later.length?'good':'';
 $('metrics').innerHTML='<h2>'+str(head)+'</h2><p>'+str(detail)+'</p><div class="totals">'+stats.map(([a,b])=>'<div><b>'+hrs(b)+'</b><small>'+a+'</small></div>').join('')+'</div>';
 $('caps').innerHTML='<div class="slotRow"><b>'+l('Your availability','Tempo disponibile')+'</b><span>'+l('30 min per step','Scatti da 30 min')+'</span></div><div class="capArray">'+timeline.map((a,i)=>{
   const n=a.slots,day=wd(a.day),dayname=dayFmt(a.day,{weekday:'long'});
   const button=(op,inc,deny)=>'<button data-day="'+i+'" data-step="'+op+'" aria-label="'+str((op<0?l('Reduce','Riduci'):l('Increase','Aumenta'))+' '+dayname+' · '+hrs(n))+'"'+(deny?' disabled':'')+'>'+inc+'</button>';
   return '<div class="day '+(n?'':'off')+'"><div class="mono">'+day+'</div><strong>'+(n?hrs(n):l('Off','Ferie'))+'</strong><div class="pm">'+button(-1,'−',!n)+button(1,'+',n===16)+'</div></div>'
 }).join('')+'</div>';
 $('go').textContent=tidy?l('See my plan','Vedi il mio piano'):l('Make it fit','Fallo su misura');
 $('go').classList.toggle('plan',tidy);
 $('rush').hidden=!demo;
 $('rush').textContent=localList?l('Edit tasks or days off','Modifica attività e giorni liberi'):alarm?l('−  Undo the rush job','−  Rimuovi l’urgenza'):l('+  An urgent issue just landed','+  È arrivata un’urgenza');
 jumper();
}
function agenda(){
 $('downloads').innerHTML='<button class="chip filled" data-download="ics"'+(plan.used?'':' disabled')+'>'+l('Save calendar','Salva calendario')+' ↓</button><button class="chip" data-download="notes">'+l('Notes','Note')+' ↓</button><button class="chip" data-download="sweater">'+l('Sweater','Maglione')+' ↓</button>';
 const notices=[];
 const post=(s,alert=false)=>notices.push('<p'+(alert?' class="alert"':'')+'>'+str(s)+'</p>');
 post(l('All times are local, starting at 09:00. Pin a task to give it priority. Change an estimate or allow extra time to see the trade-offs.','Orari locali dalle 09:00. Dai priorità a un’attività per favorirla nella scelta. Modifica una stima o aggiungi un margine per vedere cosa cambia.'));
 if(!demo&&board.fetched)post(l('GitHub read on '+board.fetched+' UTC. Use Set dates to move the plan.','Lettura di GitHub del '+board.fetched+' UTC. Usa Date per spostare il piano.'));
 if(plan.truncated)post(l('Partial snapshot. Other open issues may exist outside the sample.','Copia parziale. Potrebbero esserci altre richieste aperte.'),true);
 if(plan.all.some(t=>t.late))post(l('The date for an overdue task is already past. Its recovery target is the first day of the plan.','Per le attività già scadute il recupero è previsto il primo giorno del piano.'),true);
 if(plan.later.some(t=>t.pin))post(l('Some pins cannot fit. A pin cannot override a deadline or create working hours.','Alcune priorità restano fuori. Una priorità non può cambiare una scadenza né aggiungere ore.'),true);
 if(plan.later.some(t=>t.critical))post(l('Critical work has been deferred. Review the deadlines and pins.','Ci sono urgenze rinviate. Controlla scadenze e priorità.'),true);
 if(!!plan.skipped.length)post(l('Excluded by hand · ','Escluse manualmente · ')+plan.skipped.map(t=>'#'+t.id).join(', ')+'.');
 $('warn').innerHTML=notices.join('');
 $('agenda').innerHTML=plan.timeline.map((d,i)=>'<div class="agendaDay'+(d.slots?'':' off')+'"><div class="mono"><b>'+wd(d.day)+' '+Number(d.day.slice(-2))+'</b> · '+hrs(d.used)+' / '+hrs(d.slots)+'</div>'+
 (d.blocks.map(b=>'<button class="block" data-jump="'+b.id+'" style="--thread:'+color(b.id)+'"><span>'+h.clock(b.start)+'–'+h.clock(b.end)+'</span>'+str(plan.all.find(t=>t.id===b.id).title)+'</button>').join('')||'<div class="empty">'+(d.slots?l('Free time','Tempo libero'):l('Day off','Giorno libero'))+'</div>')+'</div>').join('');
 $('foot').innerHTML='<div class="resume"><button class="chip" data-act="top">'+l('Back to the fitting room','Torna alla prova')+' ↑</button></div><p>'+l('This page works offline. Edits last until you reload it. Saves are local files. Nothing is posted or added to your calendar.','Questa pagina funziona offline. Le modifiche restano fino al ricaricamento. I file si salvano in locale. Nessuna pubblicazione o modifica automatica del calendario.')+'</p><p>'+l('Overknit · Original Hack-mas project · ','Overknit · Progetto originale per Hack-mas · ')+(localList?l('Personal list entered on this device.','Lista personale inserita su questo dispositivo.'):demo?l('Fictional board and simulated changes.','Progetto e imprevisti inventati.'):l('Saved issues via a Sprites Custom API connector for GitHub.','Richieste lette con il connettore Custom API di Sprites per GitHub.'))+'</p>';
}
function rows(){
 const frag={all:plan.all,chosen:plan.chosen,later:plan.later,skipped:plan.skipped};
 const label={all:l('All','Tutte'),chosen:l('Fitted','In piano'),later:l('Later','Rinviate'),skipped:l('Skipped','Escluse')};
 if(filter==='skipped'&&!plan.skipped.length)filter='all';
 $('filters').innerHTML=Object.entries(frag).filter(([k,a])=>k!=='skipped'||a.length).map(([k,a])=>'<button data-filter="'+k+'" aria-pressed="'+(k===filter)+'">'+label[k]+' · '+a.length+'</button>').join('');
 $('reserveLabel').innerHTML=l(localList?'Buffer per task ':'Buffer per issue ','Margine per attività ')+'<select id="reserve">'+[0,10,25,50].map(x=>'<option '+(p.reserve===x?'selected':'')+' value="'+x+'">'+x+'%</option>').join('')+'</select>';
 $('rows').innerHTML=frag[filter].map(t=>{
    const inPlan=plan.chosen.includes(t),state=t.skip?'skipped':inPlan?'chosen':'later';
    const due=t.due?(t.late?l('Late since ','Scaduta il '):l('Due ','Entro il '))+short(t.due):l('No date','Nessuna data');
    const why=h.costOf(plan,t.id);
    let note=t.basis==='edit'?l('Your estimate','Stima personale'):t.basis==='guess'?l('Rough estimate','Stima indicativa'):t.basis==='label'?l('Time label','Etichetta oraria'):l('Size label','Etichetta taglia');
    note+=' · '+hrs(t.base)+(p.reserve?' → '+hrs(t.cost):'')+'. ';
    if(why){
      if(!why.feasible)note+=l('Needs '+hrs(why.short)+' more by '+short(plan.timeline[why.by].day)+'.','Mancano '+hrs(why.short)+' entro il '+short(plan.timeline[why.by].day)+'.');
      else{
        note+=l('Fitting this instead moves ','Inserendola rinvieresti ')+why.removed.map(x=>'#'+x).join(', ')+'.';
        if(why.added.length>1)note+=l(' Also restored ',' Tornerebbero in piano ')+why.added.filter(x=>x!==t.id).map(x=>'#'+x).join(', ')+'.';
      }
    }
    const names=[l('Optional','Facoltativa'),l('Normal','Normale'),l('High','Alta'),l('Critical','Urgente')];
    const end=Array.from({length:16},(_,i)=>i+1).concat([20,24,32,40,48,64,80,120,160]);
    if(p.edits[t.id]&&!end.includes(p.edits[t.id])){end.push(p.edits[t.id]);end.sort((a,b)=>a-b)}
    const choices=end.map(n=>'<option value="'+n+'"'+(p.edits[t.id]===n?' selected':'')+'>'+hrs(n)+'</option>').join('');
    const wasPin=p.pins.includes(t.id);
    return '<div class="entry '+(focus===t.id?'focus':'')+'" id="task'+t.id+'"><div class="job"><div class="jobName"><div class="eyebrow"><i style="--thread:'+color(t.id)+'"></i><span class="idTag">#'+t.id+'</span><span>'+label[state]+'</span><span>'+due+'</span>'+(t.critical?'<b>':'<span>')+names[t.level]+(t.critical?'</b>':'</span>')+'</div><h3>'+str(t.title)+'</h3></div><div class="rowBtns">'+
      '<select aria-label="'+l('Estimate','Stima')+' #'+t.id+'" data-edit="'+t.id+'"><option value="0"'+(!p.edits[t.id]?' selected':'')+'>'+l('Auto','Auto')+' · '+hrs((p.edits[t.id]?h.fit(board).all.find(x=>x.id===t.id):t).base)+'</option>'+choices+'</select>'+
      (t.skip?'':'<button data-pin="'+t.id+'" class="'+(wasPin?(inPlan?'on':'hot'):'')+'" aria-pressed="'+wasPin+'">'+(wasPin?l('Unpin','Togli priorità'):l('Pin','Dai priorità'))+'</button>')+
      '<button data-skip="'+t.id+'" '+(t.skip?'class="on"':'')+'>'+(t.skip?l('Restore','Ripristina'):l('Skip','Escludi'))+'</button></div></div><p class="note">'+(wasPin&&!inPlan?'<strong>'+l('Unmet pin. ','Priorità inevasa. ')+'</strong>':'')+str(note)+'</p></div>';
 }).join('')||'<p class="empty">'+l(localList?'No tasks here.':'No issues here.','Nessuna attività.')+'</p>';
}
function redraw(){
 intro();agenda();rows();
}
function update(slide=false,query=null){
 const old=plan;
 board=getBoard();p=h.policy(board,p);plan=h.fit(board,p);
 latest='';
 if(slide){
   tidy=true;
   const ch=h.change(old,plan);
   let z=[];
   if(ch.in.length)z.push(l('Added ','Entrano ')+ch.in.map(i=>'#'+i).join(', '));
   if(ch.out.length)z.push(l('Moved out ','Escono ')+ch.out.map(i=>'#'+i).join(', '));
   if(!z.length)z.push(l(localList?'The same tasks still fit':'The same issues still fit','Restano le stesse attività'));
   if(!plan.timeline.at(-1).slots)z.push(l('Last day still free','Ultimo giorno libero'));
   latest=z.join('. ')+'.';
   message(latest);
 }
 redraw();
 if(query){const el=document.querySelector(query);if(el&&!el.disabled)el.focus({preventScroll:true})}
}
function switchState(t){
  tidy=t;focus=0;latest='';intro();
  message(t?l('Fitted · ','In piano · ')+hrs(plan.used):l('Requested · ','Richieste · ')+hrs(plan.need));
}
function toggle(key,n){
 const a=p[key];
 if(a.includes(n))a.splice(a.indexOf(n),1);else a.push(n);
}
$('lang').onclick=()=>{it=!it;clearTimeout(msgTimer);$('live').textContent='';update();};
$('before').onclick=()=>switchState(false);$('after').onclick=()=>switchState(true);
$('go').onclick=()=>{if(!tidy){switchState(true);if(innerWidth<851)goTo($('stage'))}else goTo($('work'))};
$('viewJobs').onclick=()=>{filter='all';rows();goTo($('filters'))};
$('myWeek').onclick=()=>window.OverknitWeek.open({it,allowList:demo,custom:!!localList,board,policy:p,plan},(b,settings)=>{
 if(demo)localList=b;else shifted=b;
 p=settings;alarm=false;filter='all';focus=0;tidy=false;
 update();goTo($('home'));$('go').focus({preventScroll:true});
 message(l('Your dates are set. Check the fit.','Date aggiornate. Prova il maglione.'));
});
$('reset').onclick=()=>{
 localList=null;shifted=null;
 alarm=!!input.alarm;board=getBoard();p=h.policy(board,input.policy||{});filter='all';focus=0;tidy=!!input.fitted;update();
 message(l('Original snapshot restored.','Copia iniziale ripristinata.'));
};
$('rush').onclick=()=>{
 if(!demo)return;
 if(localList){$('myWeek').click();return}
 alarm=!alarm;
 if(!alarm){p.skip=p.skip.filter(x=>x!==628);p.pins=p.pins.filter(x=>x!==628);delete p.edits[628];}
 focus=0;filter='all';update(true);
};
document.addEventListener('click',e=>{
 const button=e.target.closest('button');
 if(!button||button.disabled)return;
 const d=button.dataset;
 if(d.day!=null){
   const i=+d.day;
   p.days[i]=Math.max(0,Math.min(16,p.days[i]+Number(d.step)));
   update(false,'[data-day="'+i+'"][data-step="'+d.step+'"]');
   message(wd(plan.timeline[i].day)+' · '+hrs(p.days[i])+l(' available. ',' disponibili. ')+hrs(plan.used)+l(' fitted.',' in piano.'));
 }else if(d.pin){
   focus=+d.pin;toggle('pins',focus);update(true,'[data-pin="'+focus+'"]');
 }else if(d.skip){
   focus=+d.skip;p.pins=p.pins.filter(x=>x!==focus);toggle('skip',focus);update(true,'[data-skip="'+focus+'"]');
 }else if(d.jump)move(+d.jump);
 else if(d.filter){filter=d.filter;focus=0;rows();document.querySelector('[data-filter="'+filter+'"]').focus({preventScroll:true})}
 else if(d.act==='top')goTo($('home'));
 else if(d.download){
   if(d.download==='ics'){message(l('Review dates and replace any earlier calendar.','Verifica le date e sostituisci il calendario precedente.'));download('overknit-'+plan.asOf+'.ics',h.calendar(plan),'text/calendar;charset=utf-8');}
   if(d.download==='notes')download('overknit-'+plan.asOf+'.txt',h.summary(plan,it),'text/plain;charset=utf-8');
   if(d.download==='sweater'){finishAnimation();canvas.toBlob(b=>{if(b)download('overknit-'+plan.asOf+'.png',b,'image/png')},'image/png')}
 }
});
document.addEventListener('change',e=>{
 if(e.target.id==='reserve'){p.reserve=+e.target.value;update(true,'#reserve')}
 if(e.target.dataset.edit){
    focus=+e.target.dataset.edit;
    if(+e.target.value===0)delete p.edits[focus];else p.edits[focus]=+e.target.value;
    update(true,'[data-edit="'+focus+'"]');
 }
});
$('close').onclick=()=>$('explain').close();
$('info').onclick=()=>{
 const parts=it?[
 ['Un maglione per la settimana','Il numero sul davanti indica il tempo richiesto oppure quello in piano. Le maniche si allungano in base al maggior eccesso di lavoro entro una scadenza, con un limite visivo di otto ore. Le strisce esterne indicano la composizione del lavoro.'],
 ['Cosa fa Overknit',localList?'Questa è la lista inserita in questa pagina. Puoi cambiare attività e date con Modifica lista. Tornando alla demo elimini la lista.':demo?'La dimostrazione usa otto attività inventate e una nona su richiesta. Il programma completo può leggere le attività aperte di un repository pubblico tramite il connettore Custom API di Sprites per GitHub.':'Stai leggendo una copia salvata da uno Sprite tramite Custom API per GitHub. I dati restano fermi al momento della lettura.'],
 ['Come sceglie','Presume che tu possa iniziare ogni attività dal primo giorno e interromperla ogni mezz’ora. Il programma cerca, in ordine, il maggior numero di priorità personali, di urgenze e poi il punteggio totale più alto. A parità sceglie il minor tempo. Ricalcola il piano anche forzando ciascuna attività rinviata, per mostrarti cosa ne uscirebbe.'],
 ['Da dove vengono i tempi','Usa prima le tue stime, poi le etichette con ore o taglie. Senza indicazioni assegna 1 ora alla documentazione, 3 a una novità e 2 alle altre attività. Arrotonda per eccesso alla mezz’ora. La scadenza è il giorno UTC della milestone. Per le richieste già scadute tenta il recupero il primo giorno del piano.'],
 ['Il punteggio','La priorità vale 2, 8, 15 o 20 punti. Una scadenza nei cinque giorni aggiunge da 6 a 14 punti. Anzianità e commenti valgono al massimo altri cinque. Le stime sono indicative. Il piano non conosce dipendenze, riunioni o altri calendari.'],
 ['I tuoi dati','Nessuna modifica a GitHub e nessun servizio esterno nella pagina. Il calendario è un file locale con blocchi provvisori dalle 09:00. Controlla eventuali conflitti e rimuovi il piano precedente prima di importarlo.']
 ]:[
 ['A sweater for your week','The number on the front shows requested or fitted hours. Sleeves grow with the largest shortfall by a deadline, up to eight hours of visible stretch. Coloured bands along the seams follow the work mix.'],
 ['What the agent does',localList?'You are using a list entered in this tab. Choose Edit list to change dates and tasks. Back to sample clears your list.':demo?'This demo uses eight fictional issues and one optional emergency. The full agent can read public issues through a Sprites Custom API connector for GitHub.':'This is a fixed snapshot from a Sprite using Custom API for GitHub. It cannot change the remote board.'],
 ['How it decides','Each task can start on the first day and pause at half-hour boundaries. The solver protects the most personal pins first, then the most critical issues, then the highest total score. Shorter plans break ties. It tries forcing in each deferred issue to explain what would move out.'],
 ['Where the hours come from','Your edits override time labels, then size labels. Without either we allow one hour for docs, three for a feature and two for everything else. We round up to half-hours. Deadlines use UTC milestone dates. An overdue issue gets a recovery target on day one.'],
 ['Scoring','Priorities are worth 2, 8, 15 or 20 points. A deadline in this window adds 6 to 14. Age and discussion add up to five. Estimates are provisional. The model cannot see meetings, dependencies or other calendars.'],
 ['Your data','No remote calls or writes in this page. Calendar files contain tentative local blocks starting at 09:00. Check for conflicts and remove the previous plan before importing a new one.']
 ];
 $('manual').innerHTML=parts.map(([q,b],i)=>(i?'<h3>':'<h2>')+str(q)+(i?'</h3>':'</h2>')+'<p>'+str(b)+'</p>').join('');
 $('explain').showModal();
};
redraw();
})();
