(function(g){
'use strict';
const COLORS=['yellow','green','blue','pink','purple'];
const code=x=>typeof x==='string'&&/^[A-Z0-9][A-Z0-9-]{1,39}$/.test(x)?x:'';
function freeze(c,id,example=false){
 if(!code(id)||!c||!Array.isArray(c.messages)||!c.messages.length||c.messages.length>10000)throw Error('invalid');
 return {schema:'p155.archive.v1',id,title:String(c.title||'Untitled').slice(0,300),source:String(c.source||''),capturedAt:String(c.capturedAt||''),frozenAt:new Date().toISOString(),example:!!example,scan:JSON.parse(JSON.stringify(c.scan||{})),messages:c.messages.map((m,i)=>{if(!['user','assistant'].includes(m.role)||typeof m.text!=='string')throw Error('invalid');return {index:i+1,role:m.role,text:m.text,turnKey:String(m.turnKey||''),id:String(m.id||'')}}),annotations:[]};
}
function makeAnnotation(a,index,start,end,color,note,id){
 const m=a.messages[index-1];if(!m||!Number.isInteger(index)||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>m.text.length||!COLORS.includes(color)||!m.text.slice(start,end).trim()||typeof note!=='string'||note.length>10000||!id)throw Error('invalid');
 return {id,index,start,end,quote:m.text.slice(start,end),color,note,createdAt:new Date().toISOString()};
}
function segments(text,annotations){
 const points=[...new Set([0,text.length,...annotations.flatMap(a=>[a.start,a.end])])].sort((a,b)=>a-b);
 return points.slice(0,-1).map((p,i)=>({text:text.slice(p,points[i+1]),marks:annotations.filter(a=>a.start<=p&&a.end>=points[i+1])})).filter(x=>x.text);
}
function validate(a){
 if(!a||a.schema!=='p155.archive.v1'||!Array.isArray(a.annotations)||a.annotations.length>10000)throw Error('invalid');
 const r=freeze(a,a.id,a.example);const u=new URL(a.source);if(u.protocol!=='https:'||!['chatgpt.com','chat.openai.com'].includes(u.hostname)||u.username||u.password)throw Error('invalid');u.search='';u.hash='';r.source=u.href;
 if(typeof a.frozenAt!=='string'||!Number.isFinite(Date.parse(a.frozenAt)))throw Error('invalid');r.frozenAt=a.frozenAt;
 const ids=new Set();r.annotations=a.annotations.map(m=>{if(typeof m.id!=='string'||ids.has(m.id))throw Error('invalid');ids.add(m.id);const n=makeAnnotation(r,m.index,m.start,m.end,m.color,m.note,m.id);if(n.quote!==m.quote)throw Error('invalid');n.createdAt=String(m.createdAt||r.frozenAt);return n});if(a.reading){const pos=readState({...r,reading:a.reading});if(!pos)throw Error("invalid checkpoint");r.reading=pos}return r;
}
function search(archives,opts={}){
 const norm=v=>String(v||'').normalize('NFKC').toLowerCase(),words=norm(opts.query).trim().split(/\s+/).filter(Boolean),out=[];
 for(const a of archives){if(opts.archive&&a.id!==opts.archive||opts.scope==='personal'&&a.example||opts.scope==='example'&&!a.example)continue;
 for(const n of a.annotations){if(opts.color&&n.color!==opts.color||opts.notesOnly&&!n.note.trim())continue;
 const hay=norm([a.id,a.title,n.quote,n.note].join(' '));if(words.every(w=>hay.includes(w)))out.push({archive:a,annotation:n})}}
 return out.sort((a,b)=>String(b.annotation.createdAt).localeCompare(String(a.annotation.createdAt))||a.archive.id.localeCompare(b.archive.id));
}
function record(a,n,fields,id){
 if(!a.annotations.some(x=>x.id===n.id&&x.index===n.index&&x.start===n.start&&x.end===n.end&&x.quote===n.quote)||a.messages[n.index-1]?.text.slice(n.start,n.end)!==n.quote)throw Error('source mismatch');
 const title=String(fields.title||'').trim(),content=String(fields.content||'').trim();
 if(!title||title.length>300||!content||content.length>20000||!['term','idea','knowledge'].includes(fields.type)||!['zh-Hant','en','ja','und'].includes(fields.language))throw Error('invalid');
 const m=a.messages[n.index-1];return {id,type:fields.type,title,content,tags:String(fields.tags||'').split(/[,，]/).map(v=>v.trim()).filter(Boolean),language:fields.language,status:fields.type==='idea'?'question':'claim',source:fields.includeSource&&!a.example?a.source:'',sourceTitle:a.id+' · '+a.title,capturedAt:a.capturedAt,savedAt:new Date().toISOString(),refs:[n.index],evidence:[{index:n.index,role:m.role,turnKey:fields.includeSource?m.turnKey:'',id:fields.includeSource?m.id:''}],reviewed:true,example:a.example,archiveRef:{code:a.id,frozenAt:a.frozenAt,annotationId:n.id,index:n.index,start:n.start,end:n.end}};
}
function project(a){const m=/^([A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*)-(\d+)$/.exec(a.id);return m?m[1]:''}
function checkpoint(a,index,done=false,now=new Date().toISOString()){
 if(!Number.isInteger(index)||index<1||index>a.messages.length||done&&index!==a.messages.length||!Number.isFinite(Date.parse(now)))throw Error('invalid checkpoint');
 return {index,done:!!done,updatedAt:now}
}
function readState(a){try{const p=a.reading;return p?checkpoint(a,p.index,p.done===true,p.updatedAt):null}catch{return null}}
function chapters(a){
 const out=[];for(const m of a.messages){if(!out.length||m.role==='user'){const title=m.text.replace(/\s+/g,' ').trim().slice(0,90);out.push({number:out.length+1,start:m.index,end:m.index,title,role:m.role,marks:0})}else out.at(-1).end=m.index}
 let j=0;const indexes=a.annotations.map(n=>n.index).sort((x,y)=>x-y);for(const index of indexes){while(j<out.length&&out[j].end<index)j++;if(j<out.length&&out[j].start<=index)out[j].marks++}return out
}
function shelf(archives,opts={}){
 const normal=v=>String(v||'').normalize('NFKC').toLowerCase(),words=normal(opts.query).trim().split(/\s+/).filter(Boolean),out=new Map();
 for(const a of archives){const p=project(a),r=readState(a);if(opts.project!==undefined&&opts.project!==null&&p!==opts.project||opts.scope==='personal'&&a.example||opts.scope==='example'&&!a.example||opts.reading==='unread'&&r||opts.reading==='started'&&(!r||r.done)||opts.reading==='done'&&!r?.done)continue;
 const hay=normal([a.id,a.title,...(opts.fullText?a.messages.map(m=>m.text):[])].join(' '));if(!words.every(w=>hay.includes(w)))continue;const k=JSON.stringify([a.example,p]);if(!out.has(k))out.set(k,{project:p,example:a.example,books:[],marks:0,messages:0,done:0});const g=out.get(k);g.books.push(a);g.marks+=a.annotations.length;g.messages+=a.messages.length;if(r?.done)g.done++}
 const byCode=(a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}),byRecent=(a,b)=>String(readState(b)?.updatedAt||b.frozenAt).localeCompare(String(readState(a)?.updatedAt||a.frozenAt))||byCode(a,b);
 return [...out.values()].sort((a,b)=>Number(a.example)-Number(b.example)||(!a.project)-(!b.project)||a.project.localeCompare(b.project,undefined,{numeric:true})).map(g=>({...g,books:g.books.sort(opts.sort==='recent'?byRecent:opts.sort==='desc'?(a,b)=>byCode(b,a):byCode)}))
}
// The reading index is derived from existing annotations, never from unsaved transcript text.
function readingIndex(archives,opts={}){
 const matches=search(archives,{query:opts.query,color:opts.color,scope:opts.scope||'personal',archive:opts.archive,notesOnly:opts.view==='notes'});
 const byBook=new Map();
 for(const {archive:a,annotation:n} of matches){
  if(opts.project!=null&&project(a)!==opts.project)continue;
  if(!byBook.has(a.id))byBook.set(a.id,[]);byBook.get(a.id).push(n)
 }
 return shelf(archives,{scope:opts.scope||'personal',project:opts.project}).map(g=>{
  const books=g.books.filter(a=>byBook.has(a.id)).map(a=>{
   const chaptersForBook=chapters(a),marks=byBook.get(a.id).sort((a,b)=>a.index-b.index||a.start-b.start||a.end-b.end||a.id.localeCompare(b.id));
   let ci=0;
   const entries=marks.map(n=>{while(ci+1<chaptersForBook.length&&chaptersForBook[ci].end<n.index)ci++;return {annotation:n,chapter:chaptersForBook[ci].number}})
   return {archive:a,entries}
  });
  return {project:g.project,example:g.example,books,count:books.reduce((n,b)=>n+b.entries.length,0)}
 }).filter(g=>g.count)
}
function indexText(groups,view,labels){
 const lines=[labels.heading,labels.disclaimer,''];
 for(const g of groups){
  lines.push('=== '+(g.project||labels.other)+(g.example?' · '+labels.example:'')+' ===','');
  for(const {archive:a,entries} of g.books){
   lines.push(a.id+' · '+a.title,'['+labels.snapshot+': '+a.frozenAt+']','');
   for(const {annotation:n,chapter} of entries){
    lines.push(labels.chapter+' '+chapter+' · '+a.id+' #'+n.index+' ['+labels.colors[n.color]+']');
    if(view!=='notes')lines.push(labels.quote+': '+n.quote);
    if(view!=='quotes'&&n.note.trim())lines.push(labels.note+': '+n.note);
    lines.push('')
   }
  }
 }
 return lines.join('\n')
}
// Cloud RPC mutation payload; original text is sent only on explicit creation.
function cloudMutation(id,old,next){
 if(!code(id)||old&&(!Number.isSafeInteger(old.cloudRevision)||old.cloudRevision<1)||!old&&next===null)throw Error('invalid');
 const op=next===null?'delete':old?'update':'create',data=next===null?null:validate(next);
 if(data&&data.id!==id)throw Error('invalid');
 if(old&&data&&data.frozenAt!==old.frozenAt)throw Error('immutable');
 const args={op,book_code:id,expected_revision:old?.cloudRevision||0};
 if(data&&new TextEncoder().encode(JSON.stringify(data)).length>1700000)throw {code:'54000'};
 if(op==='create')args.body=data;
 else if(op==='update'){args.body={annotations:data.annotations};if(data.reading)args.body.reading=data.reading}
 return {args,data}
}
function libraryStats(archives){return {books:archives.length,messages:archives.reduce((n,a)=>n+a.messages.length,0),marks:archives.reduce((n,a)=>n+a.annotations.length,0),bytes:archives.reduce((n,a)=>n+new TextEncoder().encode(JSON.stringify(a)).length,0)}}
function libraryBackup(archives,now=new Date().toISOString()){return {schema:'p155.archive-library.v1',exportedAt:now,archives:archives.map(validate)}}
function libraryRead(data){
 if(!data||data.schema!=='p155.archive-library.v1'||!Array.isArray(data.archives)||data.archives.length>1000)throw Error('invalid library');
 const seen=new Set();return data.archives.map(a=>{const book=validate(a);if(seen.has(book.id))throw Error('duplicate backup code');seen.add(book.id);return book})
}
function restorePlan(incoming,existing){const ids=new Set(existing.map(a=>a.id));return incoming.map(a=>({archive:a,collision:ids.has(a.id)}))}
function recoveryCopy(book,newCode){if(!code(newCode)||newCode===book.id)throw Error('invalid recovery code');return validate({...book,id:newCode})}
const api={COLORS,code,freeze,makeAnnotation,segments,validate,search,record,project,checkpoint,readState,chapters,shelf,readingIndex,indexText,cloudMutation,libraryStats,libraryBackup,libraryRead,restorePlan,recoveryCopy};if(typeof module!=='undefined')module.exports=api;else g.P155Archive=api;
})(globalThis);
