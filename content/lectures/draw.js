/* Lectures: pictures that draw themselves in time with the voice.
   L(id,title,part,scenes,notes,quiz,links). A scene is [title, words, steps].
   In the words, "|" marks the moment the next step appears. A step is a list of drawn things and actions. */
window.PIT_LECT=window.PIT_LECT||[];
{
const Y="#ffd84d",B="#5cc8ff",R="#ff7a6b",G="#7ee08a",W="#f2f0ea",D="#8f8d86",V="#c9a6ff";
const COL={y:Y,b:B,r:R,g:G,w:W,d:D,v:V};const c_=c=>COL[c]||c||W;
const e_=s=>String(s).replace(/[&<>]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[m]));
const wid=(s,z,m)=>[...s].reduce((n,ch)=>n+(m?.602:/[iljtf.,'|:;! ]/.test(ch)?.29:/[mwMW@%]/.test(ch)?.86:/[A-Z0-9]/.test(ch)?.63:.53),0)*z;
const g=(id,inner)=>`<g class="le"${id?` data-id="${id}"`:""}>${inner}</g>`;
/* text: x,y is the middle of the block; shrinks to fit w */
const text=(x,y,t,c,z=19,o={})=>{const L=String(t).split("\n"),m=o.mono;if(o.w){const k=Math.max(...L.map(l=>wid(l,z,m)));if(k>o.w)z=Math.max(9,z*o.w/k)}
  const lh=z*1.24,y0=y-(L.length-1)*lh/2+z*.35;return `<text class="${m?"mo":""}" text-anchor="${o.a||"middle"}" font-size="${z.toFixed(1)}" font-weight="${o.b?700:500}" fill="${c_(c)}">${L.map((l,i)=>`<tspan x="${x}" y="${(y0+i*lh).toFixed(1)}">${e_(l)||" "}</tspan>`).join("")}</text>`};
const H={
  big:(t,y=150,c="w",z=30,id)=>g(id,text(240,y,t,c,z,{w:452,b:1})),
  txt:(x,y,t,c="w",z=18,a="middle",id)=>g(id,text(x,y,t,c,z,{a,w:a==="middle"?2*Math.min(x,480-x)-6:a==="start"?474-x:x-6})),
  box:(x,y,w,h,t,c="b",id,o={})=>g(id,`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${o.fill?c_(c):c_(c)+"22"}" stroke="${c_(c)}" stroke-width="2"/>`+(t===""?"":text(x+w/2,y+h/2,t,o.fill?"#111":"w",o.z||18,{w:w-12,mono:o.mono,b:o.b}))),
  dot:(x,y,r,t="",c="b",id)=>g(id,`<circle cx="${x}" cy="${y}" r="${r}" fill="${t===""?c_(c):c_(c)+"22"}" stroke="${c_(c)}" stroke-width="2"/>`+(t===""?"":text(x,y,t,"w",18,{w:r*1.8}))),
  arr:(x1,y1,x2,y2,c="d",t,id,o={})=>{const an=Math.atan2(y2-y1,x2-x1),s=8,p=k=>`${(x2-s*Math.cos(an+k)).toFixed(1)},${(y2-s*Math.sin(an+k)).toFixed(1)}`,len=Math.hypot(x2-x1,y2-y1);
    return g(id,`<line class="dr" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c_(c)}" stroke-width="2.4" stroke-linecap="round" style="--n:${len.toFixed(0)}"/>`+(o.plain?"":`<polyline points="${p(.5)} ${x2},${y2} ${p(-.5)}" fill="none" stroke="${c_(c)}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`)+(t?text((x1+x2)/2+(o.dx||0),(y1+y2)/2+(o.dy??-12),t,o.tc||c,16):""))},
  line:(x1,y1,x2,y2,c="d",id)=>H.arr(x1,y1,x2,y2,c,"",id,{plain:1}),
  flow:(y,ts,c="b",id="f",h=48,na=0)=>{const n=ts.length,gap=n>4?16:22,w=(464-gap*(n-1))/n;return ts.flatMap((t,i)=>[H.box(8+i*(w+gap),y,w,h,t,Array.isArray(c)?c[i]:c,id+i,{z:18}),...(i<n-1&&!na?[H.arr(8+i*(w+gap)+w+2,y+h/2,8+(i+1)*(w+gap)-2,y+h/2,"d")]:[])])},
  cells:(y,vs,o={})=>{const n=vs.length,w=Math.min(o.w||52,460/n),x0=(o.x??240)-n*w/2,id=o.id||"c";return vs.map((v,i)=>H.box(x0+i*w+1.5,y,w-3,o.h||44,v,Array.isArray(o.c)?o.c[i]:o.c||"b",id+i,{z:o.z||19})).concat(o.ix?vs.map((_,i)=>H.txt(x0+i*w+w/2,y+(o.h||44)+13,o.ix===true?i:o.ix[i],"d",14)):[])},
  tree:(lv,o={})=>{const id=o.id||"n",r=o.r||20,y0=o.y||40,dy=o.dy||66,x0=o.x||10,wd=o.wd||460,P=[],out=[];let k=0;lv.forEach((row,l)=>row.forEach((v,i)=>{const s=wd/2**l;P.push({v,l,i,x:x0+s*(i+.5),y:y0+l*dy,k:v==null?-1:k++})}));
    for(const p of P)if(p.v!=null&&p.l){const q=P.find(z=>z.l===p.l-1&&z.i===p.i>>1),d=Math.hypot(p.x-q.x,p.y-q.y);out.push(H.line(+(q.x+(p.x-q.x)*r/d).toFixed(1),+(q.y+(p.y-q.y)*r/d).toFixed(1),+(p.x-(p.x-q.x)*r/d).toFixed(1),+(p.y-(p.y-q.y)*r/d).toFixed(1),"d"))}
    for(const p of P)if(p.v!=null)out.push(H.dot(+p.x.toFixed(1),p.y,r,p.v,o.c||"b",id+p.k));return out},
  net:(N,E,o={})=>{const r=o.r||21;return [...E.map(([a,b,c])=>{const p=N[a],q=N[b],d=Math.hypot(q[0]-p[0],q[1]-p[1]),k=[p[0]+(q[0]-p[0])*(r+2)/d,p[1]+(q[1]-p[1])*(r+2)/d,q[0]-(q[0]-p[0])*(r+3)/d,q[1]-(q[1]-p[1])*(r+3)/d].map(v=>+v.toFixed(1));return H.arr(...k,c||"d","",a+b,{plain:!o.dir})}),...Object.entries(N).map(([n,p])=>H.dot(p[0],p[1],r,p[2]??n,p[3]||"b",n))]},
  bars:(rs,o={})=>{const n=rs.length,mx=o.max||Math.max(...rs.map(r=>r[1])),h=o.h||34,y=o.y||60,gap=o.gap||16,x=o.x||130;return rs.map(([l,v,t,c],i)=>{const w=Math.max(3,(o.wd||240)*v/mx),yy=y+i*(h+gap);return g((o.id||"r")+i,text(x-10,yy+h/2,l,"w",17,{a:"end",w:x-14})+`<rect class="gr" x="${x}" y="${yy}" width="${w.toFixed(1)}" height="${h}" rx="5" fill="${c_(c||"b")}"/>`+text(x+w+8,yy+h/2,t??v,c||"b",17,{a:"start",w:476-x-w-8}))})},
  plot:(cs,o={})=>{const [x0,x1]=o.x||[0,10],[y0,y1]=o.y||[0,10],l=48,r=440,t=o.t||40,b=o.b||250,X=v=>l+(v-x0)/(x1-x0)*(r-l),Yy=v=>b-(v-y0)/(y1-y0)*(b-t);
    return {axes:[H.arr(l,b,r+18,b,"d"),H.arr(l,b,l,t-16,"d"),H.txt((l+r)/2,b+20,o.xl||"","d",16),H.txt(l+6,t-24,o.yl||"","d",16,"start")],
      cur:cs.map(([f,c,lab,lx,ly],i)=>{const p=[];for(let k=0;k<=120;k++){const v=x0+(x1-x0)*k/120,q=f(v);if(q<=y1&&q>=y0)p.push(X(v).toFixed(1)+","+Yy(q).toFixed(1))}return g("p"+i,`<polyline class="dr" style="--n:900" points="${p.join(" ")}" fill="none" stroke="${c_(c)}" stroke-width="3"/>`+(lab?text(X(lx),Yy(ly),lab,c,17):""))}),X,Y:Yy}},
  code:(y,s,z=15,id)=>{const L=s.split("\n"),k=Math.min(z,(436)/Math.max(...L.map(l=>l.length))/.602),h=L.length*k*1.5+18;return g(id,`<rect x="10" y="${y}" width="460" height="${h.toFixed(1)}" rx="9" fill="#000"/>`+L.map((l,i)=>`<text class="mo" xml:space="preserve" x="22" y="${(y+9+k*1.5*(i+.72)).toFixed(1)}" font-size="${k.toFixed(1)}" fill="${/^\s*(#|--|\/\/)/.test(l)?D:W}">${e_(l)}</text>`).join(""))},
  tab:(y,rs,o={})=>{const n=rs[0].length,ws=o.w||rs[0].map(()=>1),S=ws.reduce((a,b)=>a+b,0),h=o.h||34,xs=ws.map((_,i)=>10+460*ws.slice(0,i).reduce((a,b)=>a+b,0)/S);return rs.map((r,k)=>g((o.id||"t")+k,(k?"":"")+`<rect x="10" y="${y+k*h}" width="460" height="${h-3}" rx="5" fill="${k||o.nh?"#1d1d21":"#2c2c33"}"/>`+r.map((v,i)=>text(xs[i]+9,y+k*h+h/2-1,v,k||o.nh?(o.c?.[i]||"w"):"d",17,{a:"start",w:460*ws[i]/S-14})).join("")))},
  seq:(ns,o={})=>{const X=i=>50+i*380/(ns.length-1);return ns.flatMap((n,i)=>[H.box(X(i)-48,8,96,34,n,o.c||"b","s"+i,{z:17}),g("",`<line x1="${X(i)}" y1="42" x2="${X(i)}" y2="${o.b||290}" stroke="#444" stroke-width="2" stroke-dasharray="4 5"/>`)])},
  msg:(k,a,b,t,c="y",o={})=>{const n=o.n||2,X=i=>50+i*380/(n-1),y=72+k*(o.dy||38),s=a<b?1:-1;return H.arr(X(a)+4*s,y,X(b)-4*s,y,c,t,"m"+k)},
  hi:(id,c="y")=>({hi:id,c:c_(c)}),mv:(id,dx,dy=0)=>({mv:id,dx,dy}),out:id=>({out:id}),clr:()=>({clr:1})
};
window.LECT_H=H;
window.L=(id,title,part,scenes,notes,quiz,links)=>{const S=scenes.map(([t,raw,steps])=>{const cut=[];let n=0;const plain=raw.replace(/\s*\|\s*/g," ").trim();raw.split("|").forEach((p,i,a)=>{if(i<a.length-1){n+=p.trim().length+1;cut.push(n/plain.length)}});
    if(cut.length!==steps.length-1&&window.LECT_TEST)LECT_TEST.push(id+" / "+t+": "+(cut.length+1)+" marks, "+steps.length+" steps");return {t,say:plain,at:[0,...cut],steps}});
  PIT_LECT.push({id:"lec-"+id,title,part,scenes:S,notes,quiz,links:links||[]})};
/* the picture for one scene: every step in its own group, plus the list of actions per step */
window.lectSvg=s=>{const acts=[];const body=s.steps.map((st,i)=>{const f=[st].flat(9);acts.push(f.filter(x=>typeof x==="object"));return `<g class="ls" data-s="${i}">${f.filter(x=>typeof x==="string").join("")}</g>`}).join("");return {svg:`<svg viewBox="0 0 480 300" role="img" aria-label="Drawing for this part of the lecture">${body}</svg>`,acts}};
window.lectShow=(svg,s,acts,k)=>{const q=id=>svg.querySelectorAll(`[data-id="${id}"]`);svg.querySelectorAll(".le").forEach(n=>{n.style.transform="";n.style.opacity="";n.style.removeProperty("--hi");n.classList.remove("lit")});
  let from=0;for(let i=0;i<=k;i++)if(acts[i].some(a=>a.clr))from=i;
  svg.querySelectorAll(".ls").forEach(n=>{const i=+n.dataset.s;n.classList.toggle("on",i<=k&&i>=from)});const M={};
  for(let i=0;i<=k;i++)for(const a of acts[i]){if(a.hi)q(a.hi).forEach(n=>{n.classList.add("lit");n.style.setProperty("--hi",a.c)});if(a.mv){const m=M[a.mv]=M[a.mv]||[0,0];m[0]+=a.dx;m[1]+=a.dy;q(a.mv).forEach(n=>n.style.transform=`translate(${m[0]}px,${m[1]}px)`)}if(a.out)q(a.out).forEach(n=>n.style.opacity=.12)}};
}
