(function(g){
'use strict';
const norm=s=>typeof s==='string'?s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim():'';
const labelKey=(example,name)=>JSON.stringify([!!example,norm(name)]);
function inspect(s,scope='personal'){
 const all=s.terms||[],terms=all.filter(p=>scope==='all'||scope==='example'&&p.example||scope==='personal'&&!p.example),byId=new Map(terms.map(p=>[p.id,{...p,records:[],sourceCount:0,definitionCount:0}]));
 for(const r of s.items||[]){const p=byId.get(r.termId);if(r.type==='term'&&p&&!!r.example===!!p.example)p.records.push(r)}
 const groups=[...byId.values()],labels=new Map();
 for(const p of groups){p.sourceCount=new Set(p.records.map(r=>r.source||('unlinked:'+r.id))).size;p.definitionCount=new Set(p.records.map(r=>norm(r.content)).filter(Boolean)).size;
 for(const name of new Set([p.title,...(p.aliases||[])].map(norm).filter(Boolean))){const key=labelKey(p.example,name);if(!labels.has(key))labels.set(key,{name,example:!!p.example,ids:[]});labels.get(key).ids.push(p.id)}}
 const overlaps=[...labels.values()].filter(x=>x.ids.length>1).sort((a,b)=>b.ids.length-a.ids.length||a.name.localeCompare(b.name));
 return {groups,byId,overlaps,missing:groups.filter(p=>!norm(p.definition)),multiple:groups.filter(p=>p.definitionCount>1),unlinked:groups.filter(p=>!p.records.length||!p.records.some(r=>r.source))}
}
function sources(s,scope='personal'){
 const groups=new Map(),terms=new Map((s.terms||[]).map(p=>[p.id,p])),ideas=new Map((s.ideas||[]).map(p=>[p.id,p]));
 for(const r of s.items||[]){if(scope==='personal'&&r.example||scope==='example'&&!r.example)continue;
 let url='';try{const u=new URL(r.source);if(u.protocol==='https:'&&['chatgpt.com','chat.openai.com'].includes(u.hostname)&&!u.username&&!u.password)url=u.origin+u.pathname}catch{}
 const key=JSON.stringify([!!r.example,url?url:'unlinked:'+r.id]);if(!groups.has(key))groups.set(key,{key,url,title:r.sourceTitle||'',example:!!r.example,records:[],latest:''});const p=groups.get(key);
 const target=r.type==='term'?terms.get(r.termId):r.type==='idea'?ideas.get(r.ideaId):r;
 p.records.push({id:r.id,type:r.type,title:r.title,targetId:target?.id||'',targetTitle:target?.title||'',capturedAt:r.capturedAt||'',refs:r.refs||[]});if((r.capturedAt||'')>p.latest)p.latest=r.capturedAt;if(!p.title&&r.sourceTitle)p.title=r.sourceTitle
 }
 return [...groups.values()].sort((a,b)=>b.latest.localeCompare(a.latest)||a.title.localeCompare(b.title)||a.key.localeCompare(b.key))
}
function validatePair(s,a,b){const one=(s.terms||[]).find(p=>p.id===a),two=(s.terms||[]).find(p=>p.id===b);if(!one||!two||a===b||!!one.example!==!!two.example)throw Error('Invalid term pair');return [one,two]}
const api={inspect,sources,validatePair,norm};if(typeof module!=='undefined')module.exports=api;else g.KnowledgeCuration=api;
})(globalThis);
