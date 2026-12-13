(function(root){
'use strict';
const dayms=86400000, fmt='yukino-tg-wrapped/v2', fmtPrev='yukino-tg-wrapped/v1';
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
const kinds=['pm','group','channel','other'];
function collect(self) {
 const maps=new Map();
 function add(chat,ms,meta) {
  const o=typeof meta==='boolean'?{fromMe:meta}:meta&&typeof meta==='object'?meta:{};
  const d=new Date(ms), y=d.getUTCFullYear();
  if(!Number.isFinite(ms)||!Number.isInteger(y)||y<2013||y>2100)return;
  if(!maps.has(y))maps.set(y,{total:0,sent:self?0:null,voiceSent:self?0:null,videoSent:self?0:null,sentPm:self?0:null,sentGroups:self?0:null,sentChannels:self?0:null,sentOther:self?0:null,months:Array(12).fill(0),hours:Array(24).fill(0),chat:new Set(),day:new Map()});
  const a=maps.get(y), id=Math.floor(ms/dayms);
  a.total++;
  if(self&&o.fromMe){
   a.sent++;
   if(o.voice)a.voiceSent++;
   if(o.videoNote)a.videoSent++;
   const k=kinds.includes(o.kind)?o.kind:'other';
   if(k==='pm')a.sentPm++;else if(k==='group')a.sentGroups++;else if(k==='channel')a.sentChannels++;else a.sentOther++;
  }
  a.months[d.getUTCMonth()]++;a.hours[d.getUTCHours()]++;a.chat.add(chat);a.day.set(id,(a.day.get(id)||0)+1);
 }
 function summary(mode='export',partial=false){
  const years={};
  for(const [y,a] of maps){
   let streak=0, cur=0,prev=-2,peak=0;
   for(const day of [...a.day.keys()].sort((p,q)=>p-q)){
    cur=day===prev+1?cur+1:1;prev=day;streak=Math.max(streak,cur);peak=Math.max(peak,a.day.get(day));
   }
   years[y]={total:a.total,sent:a.sent,voiceSent:a.voiceSent,videoSent:a.videoSent,sentPm:a.sentPm,sentGroups:a.sentGroups,sentChannels:a.sentChannels,sentOther:a.sentOther,months:a.months,hours:a.hours,chats:a.chat.size,days:a.day.size,streak,peak};
  }
  return {format:fmt,mode,partial,years};
 }
 return {add,summary};
}
function date(m){
 if(/^\d{1,12}$/.test(String(m.date_unixtime??'')))return Number(m.date_unixtime)*1000;
 const v=m.date;
 if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(v))return NaN;
 return Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/i.test(v)?v:v+'Z');
}
function chatKind(type){
 if(typeof type!=='string')return 'other';
 if(type.includes('channel'))return 'channel';
 if(type.includes('supergroup')||type==='private_group')return 'group';
 if(type==='personal_chat'||type==='bot_chat')return 'pm';
 return 'other';
}
function mediaFlags(m){
 const mt=String(m?.media_type??'').toLowerCase();
 const file=String(m?.file??'').toLowerCase();
 return {
  voice:mt==='voice_message'||file.includes('voice_messages/')||file.includes('voice_message/'),
  videoNote:mt==='video_message'||file.includes('round_video_messages/')||file.includes('video_messages/')
 };
}
function analyze(raw) {
 const chats=Array.isArray(raw?.chats?.list)?raw.chats.list:Array.isArray(raw?.messages)?[raw]:null;
 if(!chats)throw Error('Это не JSON истории Telegram. Выбери result.json, а не HTML или ZIP.');
 const me=String(raw?.personal_information?.user_id??'');
 const hasSelf=/^\d+$/.test(me), c=collect(hasSelf);
 const pi=raw?.personal_information??{};
 const myName=[pi.first_name,pi.last_name].filter(Boolean).join(' ').trim().toLowerCase();
 const myUsername=String(pi.username??'').replace(/^@/,'').toLowerCase();
 // Чаты, где ты сам ничего не отправлял в этом году, в отчёт не попадают (кроме каналов).
 const activeKeys=new Set();
 if(hasSelf){
  for(const [id,chat] of chats.entries()){
   if(chatKind(chat?.type)==='channel')continue;
   for(const m of Array.isArray(chat?.messages)?chat.messages:[]){
    if(m?.type==='message'&&m.from_id==='user'+me)activeKeys.add(id+':'+new Date(date(m)).getUTCFullYear());
   }
  }
 }
 for(const [id,chat] of chats.entries()){
  const kind=chatKind(chat?.type);
  for(const m of Array.isArray(chat?.messages)?chat.messages:[]){
   if(m?.type!=='message')continue;
   const ms=date(m);
   if(hasSelf&&kind!=='channel'&&!activeKeys.has(id+':'+new Date(ms).getUTCFullYear()))continue;
   let fromMe=hasSelf&&m.from_id==='user'+me;
   if(kind==='channel'&&hasSelf){
    const author=typeof m.author==='string'?m.author.trim().toLowerCase():'';
    const own=fromMe||(!!author&&((myName&&author===myName)||(myUsername&&author.replace(/^@/,'')===myUsername)));
    if(!own)continue;
    fromMe=true;
   }
   const flags=mediaFlags(m);
   c.add(id,ms,{fromMe,voice:flags.voice,videoNote:flags.videoNote,kind});
  }
 }
 return c.summary();
}
function reader(raw){
 if(raw?.format!==fmt&&raw?.format!==fmtPrev)return analyze(raw);
 const legacy=raw.format===fmtPrev;
 const invalid=()=>{throw Error('Файл сводки GramJS повреждён или имеет неизвестный формат.');};
 if(!raw.years||typeof raw.years!=='object'||Array.isArray(raw.years))invalid();
 const extraFields=['voiceSent','videoSent','sentPm','sentGroups','sentChannels','sentOther'];
 const years={};const sum=a=>a.reduce((x,y)=>x+y,0);
 for(const [y,x] of Object.entries(raw.years)){
  if(!/^20\d\d$/.test(y)||+y<2013||!x||typeof x!=='object')invalid();
  const {total,sent,months,hours,chats,days,streak,peak}=x;
  if(![total,chats,days,streak,peak].every(count)||!total||days>366||chats>total||days>total||streak>days||peak>total||!(sent===null||count(sent)&&sent<=total))invalid();
  if(![[months,12],[hours,24]].every(([a,n])=>Array.isArray(a)&&a.length===n&&a.every(count)&&sum(a)===total))invalid();
  const extra={};
  for(const f of extraFields){
   const v=x[f];
   if(v===undefined){if(!legacy)invalid();extra[f]=null;continue;}
   if(sent===null){if(v!==null)invalid();}
   else if(!count(v)||v>sent)invalid();
   extra[f]=v;
  }
  if(sent!==null){
   if(!legacy&&(extra.voiceSent+extra.videoSent>sent||extra.sentPm+extra.sentGroups+extra.sentChannels+extra.sentOther!==sent))invalid();
  }
  years[y]={total,sent,voiceSent:extra.voiceSent,videoSent:extra.videoSent,sentPm:extra.sentPm,sentGroups:extra.sentGroups,sentChannels:extra.sentChannels,sentOther:extra.sentOther,months:[...months],hours:[...hours],chats,days,streak,peak};
 }
 return {format:fmt,mode:raw.mode==='gramjs'?'gramjs':'export',partial:raw.partial===true,years};
}
const api={analyze,collect,reader};
if(typeof module==='object'&&module.exports)module.exports=api;else root.Wrapped=api;
})(globalThis);
