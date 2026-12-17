(function(g){
'use strict';
const key=(type,id)=>JSON.stringify([type,id]);
const TYPES=['topic','term','idea','knowledge'],RELATIONS=['related','supports','challenges','prerequisite','applies'];
const clean=(v,max=300)=>typeof v==='string'?v.trim().slice(0,max):'';
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
function nodes(s){return [...(s.topics||[]).map(x=>({type:'topic',id:x.id,title:x.title,content:x.description})),...(s.terms||[]).map(x=>({type:'term',id:x.id,title:x.title,content:x.definition,example:x.example})),...(s.ideas||[]).map(x=>({type:'idea',id:x.id,title:x.title,content:x.question||x.background,example:x.example})),...(s.items||[]).filter(x=>x.type==='knowledge').map(x=>({type:'knowledge',id:x.id,title:x.title,content:x.content,example:x.example}))].map(x=>({...x,key:key(x.type,x.id)}))}
function endpoint(r){if(!r||!TYPES.includes(r.type)||!clean(r.id,200))throw Error('Invalid endpoint');return {type:r.type,id:clean(r.id,200)}}
function pair(e){const a=key(e.from.type,e.from.id),b=key(e.to.type,e.to.id);return JSON.stringify([e.kind,...(e.kind==='related'?[a,b].sort():[a,b])])}
function validate(raw){if(!Array.isArray(raw)||raw.length>10000)throw Error('Invalid network');const ids=new Set(),pairs=new Set();return raw.map(e=>{if(!e||!clean(e.id,200)||!RELATIONS.includes(e.kind))throw Error('Invalid relation');const n={id:clean(e.id,200),from:endpoint(e.from),to:endpoint(e.to),kind:e.kind,note:clean(e.note,5000),createdAt:clean(e.createdAt,80)};if(key(n.from.type,n.from.id)===key(n.to.type,n.to.id)||ids.has(n.id)||pairs.has(pair(n)))throw Error('Duplicate or self relation');ids.add(n.id);pairs.add(pair(n));return n})}
function reconcile(s){const valid=new Set(nodes(s).map(x=>x.key));return {...s,relations:validate(s.relations||[]).filter(e=>valid.has(key(e.from.type,e.from.id))&&valid.has(key(e.to.type,e.to.id)))}}
function add(s,from,to,kind,note){const n={id:uid(),from:endpoint(from),to:endpoint(to),kind,note,createdAt:new Date().toISOString()};const next=reconcile({...s,relations:[...(s.relations||[]),n]});if(!next.relations.some(e=>e.id===n.id))throw Error('Missing node');return next}
function remove(s,id){return {...s,relations:(s.relations||[]).filter(e=>e.id!==id)}}
function remap(s,type,oldId,newId){const seen=new Map(),relations=[];for(const e of s.relations||[]){const n={...e,from:e.from.type===type&&e.from.id===oldId?{type,id:newId}:e.from,to:e.to.type===type&&e.to.id===oldId?{type,id:newId}:e.to};if(key(n.from.type,n.from.id)===key(n.to.type,n.to.id))continue;const k=pair(n);if(seen.has(k)){const old=seen.get(k);if(n.note&&n.note!==old.note)old.note=clean([old.note,n.note].filter(Boolean).join(' / '),5000);continue}seen.set(k,n);relations.push(n)}return reconcile({...s,relations})}
function graph(s){const ns=nodes(s),valid=new Set(ns.map(n=>n.key)),edges=[],seen=new Set();
 function put(from,to,kind,manual=false,note='',id=''){const a=key(from.type,from.id),b=key(to.type,to.id);if(a===b||!valid.has(a)||!valid.has(b))return;const tag=JSON.stringify([kind,a,b,manual]);if(seen.has(tag))return;seen.add(tag);edges.push({from:a,to:b,kind,manual,note,id})}
 for(const n of s.topics||[]){if(n.parentId)put({type:'topic',id:n.parentId},{type:'topic',id:n.id},'hierarchy');for(const l of n.links||[])put({type:'topic',id:n.id},l,'classification')}
 for(const i of s.ideas||[])for(const id of i.termIds||[])put({type:'idea',id:i.id},{type:'term',id},'researchTerm');
 for(const r of s.relations||[])put(r.from,r.to,r.kind,true,r.note,r.id);
 return {nodes:ns,edges};
}
function subset(graph,{focus='',query='',type='',manualOnly=false,limit=80}={}){
 const es=graph.edges.filter(e=>!manualOnly||e.manual),degree=new Map();for(const e of es){degree.set(e.from,(degree.get(e.from)||0)+1);degree.set(e.to,(degree.get(e.to)||0)+1)}
 const q=clean(query).normalize('NFKC').toLowerCase(),matches=n=>(!type||n.type===type)&&(!q||[n.title,n.content].some(v=>String(v||'').normalize('NFKC').toLowerCase().includes(q)));
 let candidates=graph.nodes.filter(n=>matches(n)&&(!manualOnly||degree.has(n.key)));if(focus){const neighbors=new Set([focus]);for(const e of es){if(e.from===focus)neighbors.add(e.to);if(e.to===focus)neighbors.add(e.from)}candidates=graph.nodes.filter(n=>neighbors.has(n.key)&&(n.key===focus||matches(n)))}
 candidates.sort((a,b)=>(b.key===focus)-(a.key===focus)||(degree.get(b.key)||0)-(degree.get(a.key)||0)||a.title.localeCompare(b.title));const shown=candidates.slice(0,limit),set=new Set(shown.map(n=>n.key));return {nodes:shown,edges:es.filter(e=>set.has(e.from)&&set.has(e.to)),total:candidates.length}
}
const api={key,TYPES,RELATIONS,nodes,validate,reconcile,add,remove,remap,graph,subset};if(typeof module!=='undefined')module.exports=api;else g.KnowledgeNetwork=api;
})(globalThis);
