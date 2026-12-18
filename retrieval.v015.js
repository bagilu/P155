(function(g){
'use strict';
const TYPES=['term','idea','knowledge','topic'];
const PLAN=['background','question','hypothesis','method','data','nextSteps','notes'];
const key=(type,id)=>JSON.stringify([type,id]);
const norm=s=>typeof s==='string'?s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim():'';
const words=s=>[...new Set(norm(s).slice(0,300).split(' ').filter(Boolean))].slice(0,12);
const weights={title:20,alias:16,tag:12,linkedTerm:10,sourceTitle:7,definition:6,plan:6,content:5,description:6,recordTitle:9};
function build(state){
 const docs=[],byKey=new Map(),termMap=new Map((state.terms||[]).map(t=>[t.id,t])),records=new Map(),adj=new Map(),topics=new Map();
 for(const r of state.items||[]){const k=r.type==='term'?key('term',r.termId):r.type==='idea'?key('idea',r.ideaId):key('knowledge',r.id);if(!records.has(k))records.set(k,[]);records.get(k).push(r)}
 function make(type,p,fill){const k=key(type,p.id),rs=records.get(k)||[],fields=[],tags=[...new Set([...(p.tags||[]),...rs.flatMap(r=>r.tags||[])])];
  const put=(kind,value)=>{const n=norm(value);if(n)fields.push({kind,text:value,n})};put('title',p.title);for(const tag of tags)put('tag',tag);fill(put);
  for(const r of rs){if(type!=='knowledge'){put('recordTitle',r.title);put('content',r.content)}put('sourceTitle',r.sourceTitle)}
  const doc={key:k,type,id:p.id,title:p.title,language:p.language||'',example:p.example===true,tags,fields,sourceCount:new Set(rs.map(r=>r.source||r.sourceTitle).filter(Boolean)).size,recordCount:rs.length,aliases:p.aliases||[]};docs.push(doc);byKey.set(k,doc)
 }
 for(const p of state.terms||[])make('term',p,put=>{for(const a of p.aliases||[])put('alias',a);put('definition',p.definition)});
 for(const p of state.ideas||[])make('idea',p,put=>{for(const k of PLAN)put('plan',p[k]);for(const id of p.termIds||[]){const term=termMap.get(id);if(term&&term.example===p.example)put('linkedTerm',term.title)}});
 for(const p of state.items||[])if(p.type==='knowledge')make('knowledge',p,put=>put('content',p.content));
 for(const p of state.topics||[])make('topic',p,put=>put('description',p.description));
 function link(a,b,kind,note=''){if(a===b||!byKey.has(a)||!byKey.has(b))return;for(const [from,to] of [[a,b],[b,a]]){if(!adj.has(from))adj.set(from,[]);adj.get(from).push({key:to,kind,note})}}
 for(const p of state.ideas||[])for(const id of p.termIds||[])link(key('idea',p.id),key('term',id),'researchTerm');
 for(const p of state.topics||[]){const k=key('topic',p.id);if(p.parentId)link(k,key('topic',p.parentId),'hierarchy');for(const r of p.links||[]){const v=key(r.type,r.id);link(k,v,'classification');if(!topics.has(v))topics.set(v,[]);topics.get(v).push(k)}}
 for(const r of state.relations||[])link(key(r.from.type,r.from.id),key(r.to.type,r.to.id),'manual',r.kind);
 return {docs,byKey,adj,topics}
}
function search(index,query='',filters={}){
 const qs=words(query),whole=qs.join(' '),results=[];
 for(const d of index.docs){if(filters.type&&d.type!==filters.type||filters.language&&d.language!==filters.language||filters.scope==='personal'&&d.example||filters.scope==='example'&&!d.example)continue;
  let score=0,hit=new Set(),best=null,bestRank=0,okay=true;
  for(const q of qs){let rank=0,match=null;for(const f of d.fields){if(!f.n.includes(q))continue;hit.add(f.kind);const val=weights[f.kind]+(f.n===q?10:0)+(f.n.startsWith(q)?2:0);if(val>rank){rank=val;match=f}}if(!rank){okay=false;break}score+=rank;if(rank>bestRank){bestRank=rank;best=match}}
  if(!okay)continue;
  if(whole&&norm(d.title)===whole)score+=40;
  if(whole&&d.aliases.some(a=>norm(a)===whole))score+=25;
  const representative=best&&best.kind!=='title'?best:d.fields.find(f=>['definition','plan','content','description'].includes(f.kind))||best||d.fields[0];
  results.push({doc:d,score,matched:[...hit],excerpt:snippet(representative,qs)})
 }
 return results.sort((a,b)=>b.score-a.score||a.doc.title.localeCompare(b.doc.title)||a.doc.key.localeCompare(b.doc.key))
}
function snippet(f,qs){if(!f)return '';let i=0;for(const q of qs){const n=f.n.indexOf(q);if(n>=0){i=n;break}}const start=Math.max(0,Math.min(i-45,f.text.length-1));return (start?'…':'')+f.text.slice(start,start+230)+(f.text.length>start+230?'…':'')}
function related(index,id,limit=10){
 const d=index.byKey.get(id);if(!d)return [];const found=new Map(),tagset=new Set(d.tags.map(norm).filter(Boolean)),names=[d.title,...d.aliases].map(norm).filter(n=>n.length>=2);
 function add(k,kind,detail,score){const n=index.byKey.get(k);if(!n||k===id||n.example!==d.example&&n.type!=='topic'&&d.type!=='topic')return;const old=found.get(k)||{doc:n,score:0,reasons:[]};if(!old.reasons.some(r=>r.kind===kind&&r.detail===detail)){old.reasons.push({kind,detail});old.score=Math.max(old.score,score)}found.set(k,old)}
 for(const r of index.adj.get(id)||[])add(r.key,r.kind,r.note,100);
 for(const topic of index.topics.get(id)||[]){for(const r of index.adj.get(topic)||[])if(r.kind==='classification')add(r.key,'sameTopic',index.byKey.get(topic)?.title||'',70)}
 for(const n of index.docs){if(n.key===id)continue;const shared=n.tags.filter(tag=>tagset.has(norm(tag)));if(shared.length)add(n.key,'sameTag',shared.slice(0,3).join(' / '),40+Math.min(5,shared.length));
  if(n.type==='term'||d.type==='term'){const targetNames=[n.title,...n.aliases].map(norm).filter(v=>v.length>=2);const hits=n.fields.some(f=>['title','alias','definition','plan','content','description','recordTitle'].includes(f.kind)&&names.some(v=>f.n.includes(v)))||d.fields.some(f=>['title','alias','definition','plan','content','description','recordTitle'].includes(f.kind)&&targetNames.some(v=>f.n.includes(v)));if(hits)add(n.key,'textRelated','',25)}
 }
 return [...found.values()].sort((a,b)=>b.score-a.score||a.doc.title.localeCompare(b.doc.title)||a.doc.key.localeCompare(b.doc.key)).slice(0,limit)
}
const api={TYPES,build,search,related,norm,key};if(typeof module!=='undefined')module.exports=api;else g.KnowledgeRetrieval=api;
})(globalThis);
