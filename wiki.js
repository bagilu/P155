(function(g){
'use strict';
const clean=(v,max=300)=>typeof v==='string'?v.trim().slice(0,max):'';
const normalize=v=>clean(v).normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
const clone=x=>JSON.parse(JSON.stringify(x));
const langs=['zh-Hant','en','ja','und'], types=['term','idea','knowledge'], statuses=['claim','hypothesis','question','definition'];
const tags=x=>Array.isArray(x)?[...new Set(x.filter(v=>typeof v==='string').map(v=>clean(v,80)).filter(Boolean))].slice(0,50):[];
const aliases=x=>Array.isArray(x)?[...new Set(x.filter(v=>typeof v==='string').map(v=>clean(v)).filter(Boolean))].slice(0,100):[];
function safeSource(v){try{const u=new URL(v);return u.protocol==='https:'&&['chatgpt.com','chat.openai.com'].includes(u.hostname)&&!u.username&&!u.password?u.origin+u.pathname:''}catch{return ''}}
function archiveRef(r){if(!r||!(/^[A-Z0-9][A-Z0-9-]{1,39}$/).test(r.code)||!Number.isFinite(Date.parse(r.frozenAt))||!clean(r.annotationId,200)||!Number.isInteger(r.index)||r.index<1||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end<=r.start)return null;return {code:r.code,frozenAt:clean(r.frozenAt,80),annotationId:clean(r.annotationId,200),index:r.index,start:r.start,end:r.end}}
function item(x){if(!x||!clean(x.id,200)||!types.includes(x.type)||!clean(x.title)||!clean(x.content,20000)||!langs.includes(x.language)||!statuses.includes(x.status)||!Array.isArray(x.refs)||x.refs.some(n=>!Number.isInteger(n)||n<1))throw Error('Invalid item');
 return {id:clean(x.id,200),type:x.type,title:clean(x.title),content:clean(x.content,20000),tags:tags(x.tags),refs:[...new Set(x.refs)],language:x.language,status:x.status,source:safeSource(x.source),sourceTitle:clean(x.sourceTitle),capturedAt:clean(x.capturedAt,80),savedAt:clean(x.savedAt,80),editedAt:clean(x.editedAt,80),reviewed:x.reviewed===true,example:x.example===true,termId:clean(x.termId,200),ideaId:clean(x.ideaId,200),...(archiveRef(x.archiveRef)?{archiveRef:archiveRef(x.archiveRef)}:{}),evidence:Array.isArray(x.evidence)?x.evidence.filter(e=>e&&Number.isInteger(e.index)&&e.index>0&&['user','assistant'].includes(e.role)).map(e=>({index:e.index,role:e.role,turnKey:clean(e.turnKey,200),id:clean(e.id,200)})):[]};
}
function snapshot(x){return {title:clean(x.title),aliases:aliases(x.aliases),definition:clean(x.definition,20000),language:langs.includes(x.language)?x.language:'und'}}
function profile(x){if(!x||!clean(x.id,200)||!clean(x.title))throw Error('Invalid term');return {id:clean(x.id,200),...snapshot(x),example:x.example===true,createdAt:clean(x.createdAt,80),updatedAt:clean(x.updatedAt,80),history:Array.isArray(x.history)?x.history.map(h=>({...snapshot(h),at:clean(h.at,80),action:clean(h.action,40)})):[]}}
function sync(state,items){const terms=state.terms.map(profile),old=new Map(terms.map(t=>[t.id,t]));const next=items.map(item);
 for(const x of next){if(x.type!=='term'){x.termId='';continue}
   if(old.has(x.termId)&&old.get(x.termId).example===x.example)continue;
   const matches=terms.filter(p=>p.example===x.example&&p.language===x.language&&normalize(p.title)===normalize(x.title));
   let p=matches.length===1?matches[0]:null;
   if(!p){p={id:uid(),title:x.title,aliases:[],definition:'',language:x.language,example:x.example,createdAt:new Date().toISOString(),updatedAt:'',history:[]};terms.push(p);old.set(p.id,p)}
   x.termId=p.id;
 }
 return syncResearch({...state,items:next,terms});
}
function fromBackup(d){if(!d||!['p155.bank.v1','p155.bank.v2','p155.bank.v3','p155.bank.v4','p155.bank.v5'].includes(d.schema)||!Array.isArray(d.items)||d.items.length>20000)throw Error('Invalid backup');if(d.schema!=='p155.bank.v1'&&(!Array.isArray(d.terms)||d.terms.length>20000))throw Error('Invalid terms');
 const items=d.items.map(item),terms=(d.schema!=='p155.bank.v1'?d.terms:[]).map(profile);
 if(new Set(items.map(x=>x.id)).size!==items.length||new Set(terms.map(x=>x.id)).size!==terms.length)throw Error('Duplicate ids');
 if(['p155.bank.v3','p155.bank.v4','p155.bank.v5'].includes(d.schema)&&(!Array.isArray(d.ideas)||d.ideas.length>20000))throw Error('Invalid ideas');
 const ideas=(['p155.bank.v3','p155.bank.v4','p155.bank.v5'].includes(d.schema)?d.ideas:[]).map(ideaProfile);if(['p155.bank.v4','p155.bank.v5'].includes(d.schema)&&!Array.isArray(d.topics))throw Error('Invalid topics');
 if(new Set(ideas.map(x=>x.id)).size!==ideas.length)throw Error('Duplicate idea ids');
 return sync({terms,ideas,topics:['p155.bank.v4','p155.bank.v5'].includes(d.schema)?d.topics:[],relations:d.schema==='p155.bank.v5'?(Array.isArray(d.relations)?d.relations:(()=>{throw Error('Invalid relations')})()):[]},items);
}
function backup(s){return {schema:'p155.bank.v5',exportedAt:new Date().toISOString(),items:s.items,terms:s.terms,ideas:s.ideas||[],topics:s.topics||[],relations:s.relations||[]}}
function fingerprint(x){return JSON.stringify([x.type,x.example,x.source,x.sourceTitle,x.language,normalize(x.title),x.content,x.status,[...x.refs].sort((a,b)=>a-b),x.evidence.map(e=>[e.index,e.role,e.turnKey,e.id]),x.archiveRef||null])}
function add(s,records){const seen=new Set(s.items.map(fingerprint)),items=s.items.slice();let added=0;for(const raw of records){const x=item(raw),k=fingerprint(x);if(seen.has(k))continue;seen.add(k);items.push(x);added++}return {state:sync(s,items),added,skipped:records.length-added}}
function newTerm(s,changes){const n=snapshot(changes);if(!n.title)throw Error('Empty title');if(s.terms.some(p=>!p.example&&p.language===n.language&&normalize(p.title)===normalize(n.title)))throw Error('Duplicate term');return {...s,terms:[...s.terms,{...n,id:uid(),example:false,createdAt:new Date().toISOString(),updatedAt:'',history:[]}]}}
function edit(s,id,changes){const p=s.terms.find(x=>x.id===id);if(!p)throw Error('Missing term');const n=snapshot({...p,...changes});if(!n.title)throw Error('Empty title');if(JSON.stringify(snapshot(p))===JSON.stringify(n))return s;const at=new Date().toISOString();return {...s,terms:s.terms.map(t=>t.id===id?{...t,...n,updatedAt:at,history:[...t.history,{...snapshot(t),at,action:'edit'}]}:t)}}
function merge(s,target,other){if(target===other)throw Error('Same term');const a=s.terms.find(x=>x.id===target),b=s.terms.find(x=>x.id===other);if(!a||!b||a.example!==b.example)throw Error('Invalid merge');const at=new Date().toISOString();const n={...a,aliases:aliases([...a.aliases,b.title,...b.aliases]),definition:a.definition||b.definition,updatedAt:at,history:[...a.history,...b.history,{...snapshot(a),at,action:'merge-target'},{...snapshot(b),at,action:'merge-source'}]};return {...s,items:s.items.map(x=>x.termId===other?{...x,termId:target}:x),terms:s.terms.filter(x=>x.id!==other).map(x=>x.id===target?n:x),ideas:(s.ideas||[]).map(x=>({...x,termIds:[...new Set(x.termIds.map(v=>v===other?target:v))]}))}}
function split(s,termId,recordId){const p=s.terms.find(x=>x.id===termId),r=s.items.find(x=>x.id===recordId&&x.termId===termId);if(!p||!r)throw Error('Missing source');const n={id:uid(),title:r.title,aliases:[],definition:'',language:r.language,example:r.example,createdAt:new Date().toISOString(),updatedAt:'',history:[]};return {...s,terms:[...s.terms,n],items:s.items.map(x=>x.id===recordId?{...x,termId:n.id}:x)}}
function groups(s){return s.terms.map(p=>{const records=s.items.filter(x=>x.type==='term'&&x.termId===p.id);return {...p,records,tags:[...new Set(records.flatMap(x=>x.tags))],sources:new Set(records.map(x=>x.example?'demo:'+x.sourceTitle:x.source||x.sourceTitle)).size}})}

const STAGES=['spark','exploring','planned','active','completed','paused'];
const FIELDS=['background','question','hypothesis','method','data','nextSteps','notes'];
const ids=x=>Array.isArray(x)?[...new Set(x.map(v=>clean(v,200)).filter(Boolean))].slice(0,500):[];
function ideaSnapshot(x){return {title:clean(x.title),language:langs.includes(x.language)?x.language:'und',stage:STAGES.includes(x.stage)?x.stage:'spark',...Object.fromEntries(FIELDS.map(k=>[k,clean(x[k],20000)])),tags:tags(x.tags),termIds:ids(x.termIds)}}
function ideaProfile(x){if(!x||!clean(x.id,200)||!clean(x.title))throw Error('Invalid project');return {id:clean(x.id,200),...ideaSnapshot(x),example:x.example===true,createdAt:clean(x.createdAt,80),updatedAt:clean(x.updatedAt,80),history:Array.isArray(x.history)?x.history.map(h=>({...ideaSnapshot(h),at:clean(h.at,80),action:clean(h.action,40)})):[]}}
function makeIdea(x){return {id:uid(),...ideaSnapshot(x),example:x.example===true,createdAt:new Date().toISOString(),updatedAt:'',history:[]}}
function syncResearch(s){const ideas=(s.ideas||[]).map(ideaProfile),known=new Map(ideas.map(x=>[x.id,x]));
 for(const x of s.items){if(x.type!=='idea'){x.ideaId='';continue}
 if(known.has(x.ideaId)&&known.get(x.ideaId).example===x.example)continue;
 const p=makeIdea({title:x.title,language:x.language,tags:x.tags,example:x.example});ideas.push(p);known.set(p.id,p);x.ideaId=p.id;
 }
 return {...s,ideas};
}
function newIdea(s,changes){const p=makeIdea(changes);if(!p.title)throw Error('Empty title');return {...s,ideas:[...(s.ideas||[]),p]}}
function editIdea(s,id,changes){const p=s.ideas.find(x=>x.id===id);if(!p)throw Error('Missing project');const n=ideaSnapshot({...p,...changes});if(!n.title)throw Error('Empty title');n.termIds=n.termIds.filter(id=>s.terms.some(t=>t.id===id&&t.example===p.example));if(JSON.stringify(ideaSnapshot(p))===JSON.stringify(n))return s;const at=new Date().toISOString();return {...s,ideas:s.ideas.map(x=>x.id===id?{...x,...n,updatedAt:at,history:[...x.history,{...ideaSnapshot(x),at,action:'edit'}]}:x)}}
function mergeIdeas(s,target,other){const a=s.ideas.find(x=>x.id===target),b=s.ideas.find(x=>x.id===other);if(!a||!b||a.id===b.id||a.example!==b.example)throw Error('Invalid merge');const at=new Date().toISOString();const n={...a,...Object.fromEntries(FIELDS.map(k=>[k,a[k]||b[k]])),termIds:ids([...a.termIds,...b.termIds]),tags:tags([...a.tags,...b.tags]),updatedAt:at,history:[...a.history,...b.history,{...ideaSnapshot(a),at,action:'merge-target'},{...ideaSnapshot(b),at,action:'merge-source'}]};return {...s,items:s.items.map(x=>x.ideaId===other?{...x,ideaId:target}:x),ideas:s.ideas.filter(x=>x.id!==other).map(x=>x.id===target?n:x)}}
function splitIdea(s,projectId,recordId){const p=s.ideas.find(x=>x.id===projectId),r=s.items.find(x=>x.id===recordId&&x.ideaId===projectId&&x.type==='idea');if(!p||!r)throw Error('Missing source');const n=makeIdea({title:r.title,language:r.language,tags:r.tags,example:r.example});return {...s,ideas:[...s.ideas,n],items:s.items.map(x=>x.id===recordId?{...x,ideaId:n.id}:x)}}
function ideaGroups(s){return (s.ideas||[]).map(p=>({...p,records:s.items.filter(x=>x.type==='idea'&&x.ideaId===p.id),relatedTerms:s.terms.filter(t=>p.termIds.includes(t.id)&&t.example===p.example)}))}
function deleteIdea(s,id){if(!s.ideas.some(x=>x.id===id)||s.items.some(x=>x.ideaId===id))throw Error('Project has source records');return {...s,ideas:s.ideas.filter(x=>x.id!==id)}}
const api={normalize,newTerm,fromBackup,backup,sync,add,edit,merge,split,groups,STAGES,FIELDS,newIdea,editIdea,mergeIdeas,splitIdea,ideaGroups,deleteIdea};if(typeof module!=='undefined')module.exports=api;else g.TermWiki=api;
})(globalThis);
