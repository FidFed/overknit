/* Overknit — yarn, relaxed sleeves and a very busy cat. 
 * All paths, jacquard patterns and knitted-loop sprites are authored here.
 * The same renderer runs offline in Chrome and a local canvas test. */
(function(host,create){
 if(typeof module==='object'&&module.exports)module.exports=create();
 else host.Knit=create();
})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const W=760,H=606,T=2*Math.PI;
const color={
 R:'#e3253c',J:'#bc002e',D:'#790e35',G:'#005744',B:'#032d2e',
 K:'#32142f',N:'#1b1221',C:'#fff1c8',W:'#fff9e6',M:'#bcd9c0',
 Y:'#ffd837',A:'#ff9c18',O:'#dd5e15',Q:'#bd3018',P:'#ff7ba7',
 F:'#fa29ab',L:'#aadc27',U:'#2985ef',V:'#9a65e5',S:'#28dcbe'
};
const decor=['Y','S','F','L','V','A','P','U'];
const c=(x,m=1)=>Math.max(0,Math.min(m,x));
function rand(i){let z=Math.imul(i^0x8feaab5b,0x5384cc13);z=Math.imul(z^(z>>>15),0x6a280109);return ((z^(z>>>14))>>>0)/4294967296}
function rgb(hex,d=1){
 const n=parseInt(hex.slice(1),16);return 'rgb('+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(c(v*d,255))).join(',')+')';
}
function curve(p,x0,y0,x1,y1,x2,y2,stroke,w){
 p.beginPath();p.strokeStyle=stroke;p.lineWidth=w;p.moveTo(x0,y0);p.quadraticCurveTo(x1,y1,x2,y2);p.stroke();
}
function oval(p,x,y,w,h,fill,angle=0){
 p.fillStyle=fill;p.beginPath();p.ellipse(x,y,w,h,angle,0,T);p.fill();
}
function poly(p,xy,fill){
 p.fillStyle=fill;p.beginPath();p.moveTo(...xy[0]);
 for(let i=1;i<xy.length;i++)p.lineTo(...xy[i]);p.closePath();p.fill();
}
function star(p,x,y,r,col,rot=0,a=4){
 const pts=[];
 for(let i=0;i<2*a;i++){const t=rot+Math.PI*i/a,m=i%2?r*.25:r;pts.push([x+m*Math.cos(t),y+m*Math.sin(t)])}
 poly(p,pts,col);
}
function pad(p,x,y,w,h,r,fill){
 p.beginPath();p.roundRect(x,y,w,h,r);p.fillStyle=fill;p.fill()
}
const letters={
 '0':['01110','10001','10011','10101','11001','10001','01110'],
 '1':['00100','01100','00100','00100','00100','00100','01110'],
 '2':['01110','10001','00001','00010','00100','01000','11111'],
 '3':['11110','00001','00001','01110','00001','00001','11110'],
 '4':['00010','00110','01010','10010','11111','00010','00010'],
 '5':['11111','10000','11110','00001','00001','10001','01110'],
 '6':['01110','10000','10000','11110','10001','10001','01110'],
 '7':['11111','00001','00010','00100','01000','01000','01000'],
 '8':['01110','10001','10001','01110','10001','10001','01110'],
 '9':['01110','10001','10001','01111','00001','00001','01110'],
 'H':['10001','10001','10001','11111','10001','10001','10001'],
 '+':['00000','00100','00100','11111','00100','00100','00000'],
 '.':['0','0','0','0','0','1','1'],
 'K':['10001','10010','10100','11000','10100','10010','10001'],
 'O':['01110','10001','10001','10001','10001','10001','01110'],
 '!':['1','1','1','1','1','0','1']
};
function textPattern(t){
 let rows=Array(7).fill('');
 for(const k of t){const glyph=letters[k];if(!glyph)continue;
   rows=rows.map((r,j)=>r+(r?'0':'')+glyph[j]);}
 return rows;
}
function makeLoops(make){
 const shades=9,keys=Object.keys(color),span=20;
 const cv=make(span*shades,span*keys.length),p=cv.getContext('2d');
 p.lineCap='round';p.lineJoin='round';
 const map={};
 keys.forEach((key,i)=>{
   map[key]=i;
   for(let j=0;j<shades;j++){
     const v=color[key],a=.56+j*.068;
     p.save();p.translate(span*j,span*i);
     p.fillStyle=rgb(v,.50*a);p.fillRect(0,0,20,20);
     for(const side of [-1,1]){
       const f=d=>rgb(v,a*d);
       const line=(width,d,dx=0,dy=0)=>curve(p,10+side*7+dx,2.4+dy,10+side*6+dx,11+dy,10+side*1.1+dx,17+dy,f(d),width);
       line(9.2,.39);line(7.7,.78);line(6.3,1);line(2.5,1.22,-1.3,-1.2);
       for(let s=0;s<4;s++){
         const k=10+side*(7.4-s*1.1),y=4+s*3;
         curve(p,k-1.6,y-2.2,k,y,k+2.7,y+1.6,f(.9),.48);
       }
     }
     p.restore();
   }
 });
 function put(x,y,k,light,width=5,height=5){
   const b=Math.round(c((light-.56)/.068,8));
   this.drawImage(cv,b*span,map[k]*span,span,span,x-width*.54,y-height*.555,width*1.08,height*1.11);
 }
 return put;
}
const snow=['...x.x...','.x..x..x.','..x.x.x..','x..xxx..x','.xxxxxxx.','x..xxx..x','..x.x.x..','.x..x..x.','...x.x...'];
const heart=['.xx.xx.','xxxxxxx','xxxxxxx','.xxxxx.','..xxx..','...x...'];
const tree=['...Y...','...G...','..GLG..','.GGGGG.','..GGG..','.GGGLG.','GGGGGGG','...O...'];
function icon(m,x,y){
  if(y<0||y>=m.length||x<0||x>=m[y].length)return null;
  const a=m[y][x];return a==='.'?null:a;
}
function zig(i,j){
 const off=((i%12)+12)%12,k=Math.abs(off-6);
 if(j===0||j===8)return 'C';
 if(j===1||j===7)return off%2?'R':'J';
 const d=Math.abs(4-j);
 return k===d||k===6-d?'C':d===0&&(k===2||k===4)?'Y':(k+d)%3?'G':'B';
}
function cat(x,y){
  // Absolute coordinates from top-centre. Ears, alternating fur and bib.
  let a=Math.abs(x),col=null;
  const ear=y>=27&&y<45&&a<=21-Math.floor((y-27)/4)&&a>=19-(y-27)*1.12;
  if(ear)col=a>19-(y-27)*.18||a<20-(y-27)*1.12||y<30?'K':a>18-(y-27)*.16?'A':'P';
  const face=(x/19)**2+((y-49)/16.6)**2;
  const bib=y>=58&&y<=71&&a<12+(y-58)*.35;
  if(bib)col=a>=11+(y-58)*.35?'K':a<6+(y%3)?'W':(y+a)%4===1?'O':'A';
  if(face<=1.05){
    col=face>.936?'K':(x<0||y<53)?'A':'C';
    if(face<.94&&x>3&&y>33&&a+y<58)col='C';
    if(face<.93&&y<=41&&a<7&&y<41-a%3&&a%5<=2)col='O';
    if(face<.93&&a>=13&&(y===43||y===48||y===51||y===52))col='O';
    if(face<.94&&y>=48&&a<=Math.min(14,(y-46)*1.27))col='W';
    if(((a-8)/7.6)**2+((y-47)/7.1)**2<1)col='K';
    if(((a-8)/6.7)**2+((y-47)/6.3)**2<1)col='W';
    if(y>=53&&y<=54&&a<=3-(y-53))col='P';
    if((a<=1&&y===55)||(a>0&&a<4&&y===56)||(a===4&&y===55))col='K';
    if(a<=3&&y>=57&&y<=60&&(y<60||a<=2))col=y>58&&a<2?'F':'K';
    if(a>=12&&a<=14&&y===55)col='P';
  }
  if(a>=13&&a<=23&&[52-Math.round((a-14)*.24),55,56+Math.round((a-12)*.28)].includes(y))col='K';
  if(a<=12&&y>=63&&y<68&&a<10+(y%2))col=(((x+2)>>2)&1)?'S':'G';
  if(x>=-12&&x<=-8&&y>=65&&y<71)col=y%3?'G':'L';
  if(y>=65&&y<=71&&Math.abs(a-12)<=3-(y===65?2:0))col=y===65||Math.abs(a-12)===3?'K':y>=69&&a%2?'M':'C';
  return col;
}
function bodyPattern(x,y,mark){
 const a=Math.abs(x),i=x+36;
 if(y<9)return i%2?'D':'J';
 if(y<=17)return zig(i,y-9);
 if(y<=25){
   const k=i%12;
   if(y===25)return 'C';
   if((a+y)%8===0&&k>7)return 'Y';
   let bit=icon(heart,k-2,y-18);return bit?'C':'R';
 }
 if(y>=82&&y<=90)return zig(i,y-82);
 if(y>=91)return y===91?'J':i%2?'J':'R';
 if(y===26||y===81||y===71)return 'K';
 if(y>=72){
    let xx=x+Math.floor(mark[0].length/2);
    if(mark[y-73]&&mark[y-73][xx]==='1')return 'C';
    const dx=Math.abs(a-25);
    if(y>73&&y<80&&dx+Math.abs(y-76)<=3)return dx+Math.abs(y-76)===2?'L':'Y';
    return 'J';
 }
 const pet=cat(x,y);if(pet)return pet;
 const f=icon(snow,a-23,y-33)||icon(snow,a-22,y-56);
 if(f)return 'C';
 if(a<=6&&y>=27&&y<=33&&Math.abs(y-30)+a<=3)return y===30||!a?'Y':'C';
 if((x+2*y)%13===0&&y%2===0)return 'C';
 if((x+5*y)%11===0&&y%3===0)return 'F';
 return y%6===1?'J':'R';
}
function body(p,loop,data){
 const label=data.label,mark=textPattern(label);
 const shirt=new Path2DShim();
 const halfwidth=y=>y<14?79+6.08*y:y<38?164-.55*(y-14):y<90?151+3*Math.sin((y-39)*.07):y>94?146:148;
 const pos=(u,y)=>[380+u*halfwidth(y)+2.5*Math.sin(.11*y),46+4.55*y+Math.abs(u)**2*(y>20?4:6)+5*Math.cos(u*2.7)];
 for(let j=0;j<=99;j++)shirt.add(pos(-1,j));
 for(let j=99;j>=0;j--)shirt.add(pos(1,j));
 p.save();
 p.shadowColor='rgba(16,0,13,.52)';p.shadowOffsetY=12;p.shadowBlur=18;
 poly(p,shirt.xy,'#650e26');p.restore();
 for(let j=98;j>=0;j--){
   // In the shoulder the slope of each row supports a padded seam.
   for(let i=-36;i<=36;i++){
     let u=i/36, [x,y]=pos(u,j);
     const fold=.9+.056*Math.sin(13*u+.035*j)+.034*Math.cos(u*18-j*.031)+.13*Math.cos(u*2.2)-.22*Math.pow(Math.abs(u),7);
     const br=fold+.045*(rand((j+177)*9+i)-.5)+(j>=91?(i%2===0?.025:-.093):0);
     loop.call(p,x,y,bodyPattern(i,j,mark),br,2*halfwidth(j)/72+0.57,5.25);
   }
 }
 // Recessed neck, ribbing and a cast shadow over the yoke.
 const x=380,y=51;
 p.save();p.shadowColor='#610922c0';p.shadowBlur=7;p.shadowOffsetY=7;
 oval(p,x,y+14,84,37,'#750a2e');p.restore();
 oval(p,x,y-1,78,32,'#052623');
 for(let i=0;i<80;i++){
   const a=i/80*T;
   const shade=(.73+.24*Math.cos(a+.4))*(i%2?.8:1);
   curve(p,x+62*Math.sin(a),y-23*Math.cos(a),x+76*Math.sin(a),y+9-27*Math.cos(a),x+86*Math.sin(a),y+13-34*Math.cos(a),rgb(i%2?color.G:color.S,shade),5.95);
 }
 oval(p,x,y,61,23,'#310c21');oval(p,x,y+4,58,18,'#210c17');
 for(let i=0;i<47;i++){
   const a=i/46*Math.PI;
   curve(p,x+63*Math.cos(a),y+22*Math.sin(a),x+75*Math.cos(a),y+14+27*Math.sin(a),x+85*Math.cos(a),y+15+34*Math.sin(a),rgb(i%2?color.G:color.S,.74+.16*Math.sin(a)),5.1);
 }
 // Pinprick highlights in the cat's eyes. The pupils follow the fit.
 for(const side of [-1,1]){
   const [ex,ey]=pos(side*8/36,47);
   const shift=side*(-1-6*(1-data.r));
   oval(p,ex+shift,ey-2,14.2,19.5,'#26112a',-.11*side);
   oval(p,ex+shift-4.2,ey-10,4.7,5.2,'#fffada');
   oval(p,ex+shift+4.5,ey+4,2.1,2.1,'#ffb946');
 }
 const cord=[[235,178],[276,207],[311,195],[347,188],[392,175],[433,184],[461,211],[511,194],[533,176]];
 garland(p,cord,1,1);
 for(let k=0;k<2;k++){
   let x0=380+(k?-100:100),y0=351;
   bell(p,x0,y0,(k?-.23:.4),.84);
 }
}
function Path2DShim(){this.xy=[];this.add=v=>this.xy.push(v)}
function bell(p,x,y,angle,scale){
 p.save();p.translate(x,y);p.rotate(angle);p.scale(scale,scale);
 p.lineCap='round';
 p.strokeStyle='#7f3921';p.lineWidth=4;p.beginPath();p.arc(0,-12,6,0,T);p.stroke();
 oval(p,1,3,14,14,'#5d1735');
 const g=p.createRadialGradient(-4,-6,1,1,3,15);
 g.addColorStop(0,'#fff9c6');g.addColorStop(.38,'#ffdf31');g.addColorStop(.76,'#ffa306');g.addColorStop(1,'#a24e0e');
 oval(p,0,0,14,14,g);curve(p,-14,0,-1,5,14,0,'#ffed50',3);
 curve(p,-6,6,-3,9,7,9,'#552337',2.4);
 oval(p,-6,6,2.4,2.7,'#762d20');oval(p,7,9,2,2.2,'#762d20');
 p.restore();
}
function garland(p,pts,scale,phase){
 p.save();p.lineCap='round';
 for(let i=1;i<pts.length;i++){
    const [x,y]=pts[i-1],[u,v]=pts[i];
    curve(p,x,y,(x+u)/2,(y+v)/2+12*scale,u,v,'#311431',3.3*scale);
    curve(p,x,y-1,(x+u)/2,(y+v)/2+11*scale,u,v-1,'#066444',1.5*scale);
 }
 for(let i=0;i<pts.length;i++){
   const [x,y]=pts[i];p.save();p.translate(x,y);p.scale(scale,scale);
   const a=.43*Math.sin(9*i+3);p.rotate(a);
   pad(p,-4,-1,8,7,1.4,'#102529');
   const col=['#f6fc20','#33eeff','#ff3ed0','#84fe4c','#ffc546'][i%5];
   const glow=p.createRadialGradient(0,12,1,0,12,22);
   glow.addColorStop(0,col+'ce');glow.addColorStop(1,col+'00');oval(p,0,12,22,22,glow);
   oval(p,0,12,5.2,8.5,col);
   oval(p,-1.2,10.5,2.1,4.8,'#fffcd7');
   if(i%3===phase)star(p,4,14,7,'#fffae5',.24);
   p.restore();
 }
 p.restore();
}
function knots(r){
 // A continuous cubic profile, reparametrised by arc length. Rows on
 // the outside of an elbow stretch while inside loops bunch together.
 const path=[[136,145],[187,160],[233,214],[251,279],[261,338],[272,392],[279,439],[264,480],[226,511],[173,525],[119,523],[73,511],[38,492]];
 const d=[0],pts=[];
 const at=i=>path[Math.min(path.length-1,Math.max(0,i))];
 for(let i=0;i<path.length-1;i++){
   const a=at(i-1),b=at(i),c=at(i+1),e=at(i+2);
   for(let j=0;j<20;j++){
     const t=j/20;
     const q=b.map((v,k)=>.5*(2*v+(-a[k]+c[k])*t+(2*a[k]-5*v+4*c[k]-e[k])*t*t+(-a[k]+3*v-3*c[k]+e[k])*t*t*t));
     if(pts.length){
       const end=pts.at(-1);d.push(d.at(-1)+Math.hypot(end[0]-q[0],end[1]-q[1]));
     }
     pts.push(q);
   }
 }
 const length=314+249*r,step=4.8,rows=Math.round(length/step);
 function find(t){
   let i=1;while(i<d.length-1&&d[i]<t)i++;
   const u=c((t-d[i-1])/(d[i]-d[i-1]));
   return pts[i].map((x,k)=>x*u+(1-u)*pts[i-1][k]);
 }
 const records=[];
 for(let i=0;i<=rows;i++){
   const k=i*length/rows,a=find(k-7),b=find(k+7),xy=find(k);
   const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
   const radius=62-14*(1-Math.exp(-k/230))-4*c((i-rows+12)/4);
   records.push({xy,angle,radius,point:s=>[xy[0]-s*Math.sin(angle),xy[1]+s*Math.cos(angle)]});
 }
 return records;
}
function sleeve(p,loop,rows,side,data){
 p.save();p.translate(380,0);p.scale(side,1);
 const n=rows.length-1;
 const l=rows.map(b=>b.point(-b.radius)),q=rows.map(b=>b.point(b.radius)).reverse();
 p.save();p.shadowColor='#260a20af';p.shadowOffsetY=10;p.shadowBlur=19;poly(p,l.concat(q),'#a80d32');p.restore();
 const slots=data.patches||[];
 for(let i=0;i<=n;i++){
   const row=rows[i],a=rows[Math.max(0,i-1)],b=rows[Math.min(n,i+1)];
   p.save();p.translate(...row.xy);p.rotate(row.angle-Math.PI/2);
   for(let u=-11;u<=11;u++){
     const tr=u/11;
     const x=-tr*row.radius;
     const phase=(i+1)%36,z=n-i;
     let hue;
     if(z<10)hue=u%2?'G':'S';
     else if(z===10||z===13)hue='C';
     else if(z<13)hue='R';
     else if(phase<=8)hue=zig(u+4,phase);
     else if(phase<=19){
       const k=icon(snow,u+4,phase-10);
       hue=k?'C':Math.abs(u)>7?(((i+u)%4)?'J':'Y'):'R';
     } else if(phase<=22)hue=phase%2?'Y':'C';
     else if(phase<=31)hue=icon(tree,u+3,phase-24)||((i+u)%4?'C':'W');
     else hue=phase%2?'F':'C';
     if(z>=14&&Math.abs(u)>8&&slots.length){
       let id=slots[Math.min(slots.length-1,Math.floor((i/(n-13))*slots.length))];
       hue=decor[Math.abs(id)%decor.length];
     }
     const w=2*row.radius/22;
     const lo=a.point(tr*a.radius),hi=b.point(tr*b.radius);
     const dh=Math.hypot(lo[0]-hi[0],lo[1]-hi[1])/(i===0||i===n?1:2);
     let shade=.94-.24*tr*tr-.067*tr*side+.078*Math.sin(i*.27+tr*.9)+.039*rand(i*21+u+12);
     if(z<10&&u%2)shade-=.16;
     loop.call(p,x,0,hue,shade,w+.32,Math.max(2.4,dh*1.14+.3));
   }
   p.restore();
 }
 const end=rows[n];
 for(const k of [-1,1]){
   const u=end.point(k*34);
   bell(p,u[0],u[1]+8,k*.59,.7);
 }
 p.restore();
}
function render(p,make,options={}){
 const data=Object.assign({label:'17H',r:1,patches:[]},options);
 data.r=c(data.r);
 const loops=makeLoops(make);
 p.save();p.lineJoin='round';p.lineCap='round';
 const rows=knots(data.r);
 for(const dir of [-1,1])sleeve(p,loops,rows,dir,data);
 body(p,loops,data);
 p.restore();
 return {cuff:rows.at(-1).xy,rows:rows.length};
}
return {render,W,H,decor,color,star,garland,knots};
});
