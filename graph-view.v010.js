(function(g){
'use strict';
const palette={topic:'#a1732d',term:'#167a77',idea:'#8151a4',knowledge:'#3768ac'};
function layout(graph,w,h,focus){
 const ns=graph.nodes.map((n,i)=>{const a=i*Math.PI*2/Math.max(1,graph.nodes.length),r=Math.min(w,h)*.32;return {...n,x:w/2+Math.cos(a)*r,y:h/2+Math.sin(a)*r,vx:0,vy:0}}),map=new Map(ns.map(n=>[n.key,n]));
 if(ns.length===1){ns[0].x=w/2;ns[0].y=h/2;return ns}
 const edges=graph.edges.map(e=>[map.get(e.from),map.get(e.to)]).filter(e=>e[0]&&e[1]);const target=Math.max(65,Math.min(190,Math.sqrt(w*h/Math.max(1,ns.length))*.82));
 for(let tick=0;tick<150;tick++){
  for(let i=0;i<ns.length;i++)for(let j=i+1;j<ns.length;j++){const a=ns[i],b=ns[j],dx=a.x-b.x||.01,dy=a.y-b.y||.01,d=Math.max(8,Math.hypot(dx,dy)),f=Math.min(16,3600/(d*d));a.vx+=dx/d*f;a.vy+=dy/d*f;b.vx-=dx/d*f;b.vy-=dy/d*f}
  for(const [a,b] of edges){const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy)),f=(d-target)*.016;a.vx+=dx/d*f;a.vy+=dy/d*f;b.vx-=dx/d*f;b.vy-=dy/d*f}
  for(const n of ns){n.vx+=(w/2-n.x)*.004;n.vy+=(h/2-n.y)*.004;if(n.key===focus){n.x=w/2;n.y=h/2;n.vx=n.vy=0;continue}n.vx*=.78;n.vy*=.78;n.x=Math.max(45,Math.min(w-45,n.x+n.vx));n.y=Math.max(35,Math.min(h-35,n.y+n.vy))}
 }return ns
}
function mount(canvas,graph,choice,focus,onSelect){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,ns=layout(graph,w,h,focus),map=new Map(ns.map(n=>[n.key,n]));let zoom=1,px=0,py=0,start=null;
 function draw(){ctx.clearRect(0,0,w,h);ctx.fillStyle='#fbfdfc';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(px,py);ctx.scale(zoom,zoom);
  for(const e of graph.edges){const a=map.get(e.from),b=map.get(e.to);if(!a||!b)continue;ctx.strokeStyle=e.manual?'#a06637':'#b7c7c3';ctx.lineWidth=(e.manual?2:1.2)/zoom;ctx.setLineDash(e.manual?[]:[4,4]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();if(e.manual&&e.kind!=='related'){const ang=Math.atan2(b.y-a.y,b.x-a.x),x=b.x-Math.cos(ang)*13,y=b.y-Math.sin(ang)*13;ctx.fillStyle='#a06637';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(ang-.5)*8,y-Math.sin(ang-.5)*8);ctx.lineTo(x-Math.cos(ang+.5)*8,y-Math.sin(ang+.5)*8);ctx.closePath();ctx.fill()}}
  ctx.setLineDash([]);ctx.textAlign='center';ctx.textBaseline='top';ctx.font='13px system-ui, sans-serif';
  for(const n of ns){const selected=n.key===choice,r=selected?13:10;ctx.beginPath();ctx.arc(n.x,n.y,r,0,Math.PI*2);ctx.fillStyle=palette[n.type]||'#52665a';ctx.fill();if(selected){ctx.strokeStyle='#213b36';ctx.lineWidth=3;ctx.stroke()}const label=Array.from(n.title).length>17?Array.from(n.title).slice(0,17).join('')+'…':n.title;const textWidth=ctx.measureText(label).width;ctx.fillStyle='rgba(255,255,255,.91)';ctx.fillRect(n.x-textWidth/2-3,n.y+r+3,textWidth+6,17);ctx.fillStyle='#233e35';ctx.fillText(label,n.x,n.y+r+4)}
  ctx.restore()
 }
 function coord(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*w/r.width,y:(e.clientY-r.top)*h/r.height}}
 canvas.onpointerdown=e=>{const p=coord(e);start={...p,px,py,moved:false};canvas.setPointerCapture?.(e.pointerId)};
 canvas.onpointermove=e=>{if(!start)return;const p=coord(e),dx=p.x-start.x,dy=p.y-start.y;if(Math.hypot(dx,dy)>5)start.moved=true;if(start.moved){px=start.px+dx;py=start.py+dy;draw()}};
 canvas.onpointerup=e=>{if(!start)return;const p=coord(e),click=!start.moved;start=null;if(click){const hit=ns.slice().reverse().find(n=>Math.hypot((p.x-px)/zoom-n.x,(p.y-py)/zoom-n.y)<18);if(hit)onSelect(hit.key)}};
 canvas.onpointercancel=()=>{start=null};
 function scale(f){const old=zoom;zoom=Math.max(.45,Math.min(4,zoom*f));px=w/2-(w/2-px)*zoom/old;py=h/2-(h/2-py)*zoom/old;draw()}
 draw();return {zoomIn:()=>scale(1.25),zoomOut:()=>scale(.8),reset:()=>{zoom=1;px=py=0;draw()}}
}
g.GraphView={mount,palette};
})(globalThis);
