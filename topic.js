(function(g){
'use strict';
const norm=v=>String(v??'').normalize('NFKC').toLowerCase(), words=q=>[...new Set(norm(q).trim().split(/\s+/).filter(Boolean))];
const validScope=['personal','all','example'], validMode=['all','any'], validSource=['both','original','notes'];
function criteria(c){
 if(!c||typeof c.query!=='string'||c.query.length>300||!words(c.query).length||words(c.query).length>20||!validScope.includes(c.scope)||!validMode.includes(c.match)||!validSource.includes(c.source)||typeof c.project!=='string'||c.project.length>40)throw Error('invalid criteria');
 return {query:c.query.trim(),scope:c.scope,match:c.match,source:c.source,project:c.project};
}
function profile(p){if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>100||typeof p.id!=='string'||!(/^[a-zA-Z0-9-]{1,80}$/).test(p.id))throw Error('invalid profile');return {id:p.id,name:p.name.trim(),...criteria(p)}}
function read(data){if(!data||data.schema!=='p155.reading-topics.v1'||!Array.isArray(data.topics)||data.topics.length>100)throw Error('invalid topic file');const ids=new Set();return data.topics.map(x=>{const p=profile(x);if(ids.has(p.id))throw Error('duplicate');ids.add(p.id);return p})}
function pack(topics){return {schema:'p155.reading-topics.v1',topics:topics.map(profile)}}
function merge(existing,incoming){const ids=new Set(existing.map(x=>x.id)),names=new Set(existing.map(x=>norm(x.name))),out=[...existing];let skipped=0;for(const p of incoming.map(profile)){if(ids.has(p.id)||names.has(norm(p.name))||out.length>=100){skipped++;continue}ids.add(p.id);names.add(norm(p.name));out.push(p)}return {topics:out,added:out.length-existing.length,skipped}}
function matches(text,ws,mode){const h=norm(text);return mode==='any'?ws.some(w=>h.includes(w)):ws.every(w=>h.includes(w))}
function excerpt(text,ws){if(text.length<=600)return text;const lower=text.toLowerCase();let i=-1;for(const w of ws){const j=lower.indexOf(w);if(j>=0&&(i<0||j<i))i=j}const start=Math.max(0,i-140),end=Math.min(text.length,start+600);return (start?'…':'')+text.slice(start,end)+(end<text.length?'…':'')}
function search(archives,raw,projectOf){
 const c=criteria(raw),ws=words(c.query),out=[];
 for(const a of archives){
  if(c.scope==='personal'&&a.example||c.scope==='example'&&!a.example||c.project!=='*'&&projectOf(a)!==c.project)continue;
  const by=new Map();if(c.source!=='original')for(const n of a.annotations){if(!matches(n.quote+' '+n.note,ws,c.match))continue;if(!by.has(n.index))by.set(n.index,[]);by.get(n.index).push(n)}
  for(const m of a.messages){const original=c.source!=='notes'&&matches(m.text,ws,c.match),notes=by.get(m.index)||[];if(!original&&!notes.length)continue;out.push({archive:a,message:m,original,notes,excerpt:original?excerpt(m.text,ws):''})}
 }
 return out.sort((x,y)=>Number(x.archive.example)-Number(y.archive.example)||x.archive.id.localeCompare(y.archive.id,undefined,{numeric:true})||x.message.index-y.message.index);
}
const api={criteria,profile,read,pack,merge,search};if(typeof module!=='undefined')module.exports=api;else g.P155Topic=api;
})(globalThis);
