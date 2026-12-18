(function(g){
'use strict';
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
const clean=(v,max=300)=>typeof v==='string'?v.trim().slice(0,max):'';
const TYPES=['term','idea','knowledge'],LIMIT=1000,DEPTH=30;
function items(s){return [...(s.terms||[]).map(x=>({type:'term',id:x.id,title:x.title,content:x.definition,example:x.example})),...(s.ideas||[]).map(x=>({type:'idea',id:x.id,title:x.title,content:[x.question,x.background,x.nextSteps].filter(Boolean).join('\n'),example:x.example})),...(s.items||[]).filter(x=>x.type==='knowledge').map(x=>({type:'knowledge',id:x.id,title:x.title,content:x.content,example:x.example}))]}
const key=(type,id)=>JSON.stringify([type,id]);
function refs(x){const result=[],seen=new Set();if(!Array.isArray(x))return result;for(const r of x){if(!r||!TYPES.includes(r.type)||!clean(r.id,200))throw Error('Invalid link');const id=clean(r.id,200),k=key(r.type,id);if(!seen.has(k)){seen.add(k);result.push({type:r.type,id})}}return result}
function node(x){if(!x||!clean(x.id,200)||!clean(x.title))throw Error('Invalid topic');return {id:clean(x.id,200),parentId:clean(x.parentId,200),title:clean(x.title),description:clean(x.description,20000),links:refs(x.links),createdAt:clean(x.createdAt,80),updatedAt:clean(x.updatedAt,80)}}
function validate(raw){if(!Array.isArray(raw)||raw.length>LIMIT)throw Error('Invalid topics');const nodes=raw.map(node),map=new Map(nodes.map(x=>[x.id,x]));if(map.size!==nodes.length)throw Error('Duplicate topic id');for(const n of nodes){let k=n.parentId,seen=new Set([n.id]);while(k){if(seen.has(k)||!map.has(k)||seen.size>=DEPTH)throw Error('Invalid hierarchy');seen.add(k);k=map.get(k).parentId}}return nodes}
function reconcile(s){const valid=new Set(items(s).map(x=>key(x.type,x.id)));return {...s,topics:validate(s.topics||[]).map(n=>({...n,links:n.links.filter(r=>valid.has(key(r.type,r.id)))}))}}
function create(s,title,parentId=''){const n=node({id:uid(),parentId,title,description:'',links:[],createdAt:new Date().toISOString()});return reconcile({...s,topics:[...(s.topics||[]),n]})}
function edit(s,id,changes){const old=s.topics.find(n=>n.id===id);if(!old)throw Error('Missing topic');const n=node({...old,...changes,id:old.id,updatedAt:new Date().toISOString()});return reconcile({...s,topics:s.topics.map(x=>x.id===id?n:x)})}
function remove(s,id){if(!s.topics.some(x=>x.id===id)||s.topics.some(x=>x.parentId===id))throw Error('Remove children first');return {...s,topics:s.topics.filter(x=>x.id!==id)}}
function descendant(s,id){const found=new Set([id]);let changed=true;while(changed){changed=false;for(const n of s.topics||[])if(found.has(n.parentId)&&!found.has(n.id)){found.add(n.id);changed=true}}return found}
function remap(s,type,oldId,newId){return reconcile({...s,topics:(s.topics||[]).map(n=>({...n,links:n.links.map(r=>r.type===type&&r.id===oldId?{type,id:newId}:r)}))})}
function catalog(s){const all=items(s),map=new Map(all.map(x=>[key(x.type,x.id),x])),linked=new Set((s.topics||[]).flatMap(n=>n.links.map(r=>key(r.type,r.id))));return {all,unassigned:all.filter(x=>!linked.has(key(x.type,x.id))),forTopic:topic=>topic.links.map(r=>map.get(key(r.type,r.id))).filter(Boolean)}}
const api={key,validate,reconcile,create,edit,remove,descendant,remap,catalog};if(typeof module!=='undefined')module.exports=api;else g.KnowledgeTree=api;
})(globalThis);
