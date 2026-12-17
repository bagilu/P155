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
 const ids=new Set();r.annotations=a.annotations.map(m=>{if(typeof m.id!=='string'||ids.has(m.id))throw Error('invalid');ids.add(m.id);const n=makeAnnotation(r,m.index,m.start,m.end,m.color,m.note,m.id);if(n.quote!==m.quote)throw Error('invalid');n.createdAt=String(m.createdAt||r.frozenAt);return n});return r;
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
const api={COLORS,code,freeze,makeAnnotation,segments,validate,search,record};if(typeof module!=='undefined')module.exports=api;else g.P155Archive=api;
})(globalThis);
