'use strict';
const l10n=window.WrappedL, W=l10n.t, pick=l10n.choose;
const by=id=>document.getElementById(id), nf=new Intl.NumberFormat(l10n.tag);
const monthFormat=new Intl.DateTimeFormat(l10n.tag,{month:'short',timeZone:'UTC'});
const mon=Array.from({length:12},(_,i)=>monthFormat.format(Date.UTC(2026,i,1)));
const messages=n=>pick(num(n)+' '+({one:'сообщение',few:'сообщения',many:'сообщений'}[l10n.plural(n)]||'сообщения'),num(n)+' '+(n===1?'message':'messages'),num(n)+' 条消息');
const num=x=>x===null?'—':nf.format(x);
let report, worker, exemplar=false;
function validYearSummary(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const keys=['version','year','total','chats','days','streak','peak','partial'];
 if(Object.hasOwn(value,'sent'))keys.push('sent');
 return Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k)&&Number.isSafeInteger(value[k])&&value[k]>=0)
  &&value.version===1&&value.year>=2013&&value.year<=2099&&value.total>0&&value.total<=2147483647
  &&value.chats<=value.total&&value.days<=Math.min(366,value.total)&&value.streak<=value.days
  &&value.peak<=value.total&&value.partial<=1&&(!Object.hasOwn(value,'sent')||value.sent<=value.total);
}
let stopStatsTransfer=()=>{};
function statsTransfer(year,x){
 stopStatsTransfer();
 let section=by('stats-transfer');if(section)section.remove();
 if(exemplar||location.origin!=='https://wrapped.yukino.my')return;
 const summary={version:1,year:Number(year),total:x.total,chats:x.chats,days:x.days,streak:x.streak,peak:x.peak,partial:report.partial?1:0};
 if(x.sent!=null)summary.sent=x.sent;
 if(!validYearSummary(summary))return;
 const stats='https://stats.yukino.my',url=stats+'/?view=telegram';
 section=document.createElement('div');section.id='stats-transfer';
 const hint=document.createElement('p');hint.textContent=W("В Stats уйдут только цифры за выбранный год. Сводка останется в этом браузере.");
 const go=document.createElement('button');go.type='button';go.className='primary';go.textContent=W("В Stats");
 const json=document.createElement('button');json.type='button';json.className='quiet';json.textContent=W("Скачать сводку JSON");
 const status=document.createElement('p');status.setAttribute('role','status');
 const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent=W("Открыть Telegram в Stats");link.hidden=true;
 section.append(hint,go,json,status,link);by('save').parentElement.after(section);
 json.onclick=()=>{const a=document.createElement('a'),blob=URL.createObjectURL(new Blob([JSON.stringify(summary)],{type:'application/json'}));a.href=blob;a.download='wrapped-stats-'+year+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(blob),1000);link.hidden=false;};
 const fallback=()=>{status.textContent=W("Для ручного переноса скачай сводку JSON и выбери её в Stats.");link.hidden=false;};
 go.onclick=()=>{
  stopStatsTransfer();let peer,nonce;
  const stop=()=>{clearTimeout(timer);window.removeEventListener('message',receive);go.disabled=false;stopStatsTransfer=()=>{};};
  function receive(e){
   const m=e.data;
   if(e.origin!==stats||e.source!==peer||!m||Object.keys(m).length!==2||typeof m.nonce!=='string'||!/^[a-f0-9-]{36}$/.test(m.nonce))return;
   if(!nonce&&m.kind==='stats.ready.v1'){nonce=m.nonce;peer.postMessage({kind:'wrapped.year.v1',nonce,summary},stats);}
   else if(nonce===m.nonce&&m.kind==='stats.saved.v1'){stop();status.textContent=W("Сводка сохранена в Stats.");}
  }
  const timer=setTimeout(()=>{stop();fallback();},15000);
  stopStatsTransfer=stop;window.addEventListener('message',receive);go.disabled=true;
  try{peer=window.open(url,'_blank');}catch{}
  if(!peer||peer.closed){stop();fallback();}else status.textContent=W("Ожидаем Stats…");
 };
}
function set(data,demo=false){
 report=data;exemplar=demo;
 const years=Object.keys(data.years).sort((a,b)=>b-a);
 if(!years.length){clear(false);by('status').textContent=W("В этом файле нет сообщений для отчёта.");return;}
 by('status').textContent='';by('year').replaceChildren(...years.map(y=>new Option(y,y)));
 by('report').hidden=false;paint();by('report').scrollIntoView({block:'start'});
}
function paint(){
 const y=by('year').value,x=report.years[y];
 statsTransfer(y,x);
 by('source').textContent=exemplar?W("ПРИМЕР / ВЫМЫШЛЕННЫЕ ДАННЫЕ"):report.mode==='gramjs'?W("ЛОКАЛЬНЫЙ GRAMJS"):W("ЭКСПОРТ TELEGRAM DESKTOP");
 by('report-year').textContent=y;
 const notices=[W("Считаем сообщения из выбранной истории, а не из всего аккаунта. Дни и часы: UTC. В каналах учитываем только сообщения, отправленные тобой от своего имени. Чаты, где ты сам ничего не отправлял за выбранный год, в отчёт не попадают.")];
 if(report.partial)notices.push(W("Сводка частичная: достигнут лимит сканирования или Telegram не отдал часть истории."));
 if(x.sent===null)notices.push(W("Экспорт не указал владельца, поэтому отдельно свои сообщения не считаем."));
 by('coverage').textContent=notices.join(' ');
 for(const k of ['total','sent','chats','days','streak','peak'])by(k).textContent=num(x[k]);
 by('total-sent').textContent=num(x.sent);
 by('voice-sent').textContent=num(x.voiceSent);
 by('video-sent').textContent=num(x.videoSent);
 by('sent-pm').textContent=num(x.sentPm);
 by('sent-groups').textContent=num(x.sentGroups);
 by('sent-channels').textContent=num(x.sentChannels);
 const peak=Math.max(...x.months),hpeak=Math.max(...x.hours);
 by('top-month').textContent=mon[x.months.indexOf(peak)]+' · '+messages(peak);
 by('top-hour').textContent=String(x.hours.indexOf(hpeak)).padStart(2,'0')+':00 UTC · '+messages(hpeak);
 by('months').replaceChildren(...x.months.map((n,i)=>{
  const d=document.createElement('div');d.className='bar';
  const t=document.createElement('span');t.textContent=mon[i];
  const m=document.createElement('meter');m.min=0;m.max=peak;m.value=n;m.setAttribute('aria-label',mon[i]+': '+num(n));
  const c=document.createElement('span');c.textContent=num(n);d.append(t,m,c);return d;
 }));
 by('hours').replaceChildren(...x.hours.map((n,h)=>{const d=document.createElement('span');d.textContent=String(h).padStart(2,'0');d.title=d.textContent+':00 UTC · '+num(n);d.setAttribute('aria-label',d.title);if(n===hpeak)d.className='hot';return d;}));
}
function stop(){if(worker){worker.terminate();worker=null;}}
function clear(restore=true){stopStatsTransfer();stop();report=null;if(by('file'))by('file').value='';by('report').hidden=true;by('year').replaceChildren();for(const k of ['report-year','coverage','total','sent','chats','days','streak','peak','total-sent','voice-sent','video-sent','sent-pm','sent-groups','sent-channels','months','hours','top-month','top-hour','source'])by(k).replaceChildren();by('status').textContent='';if(restore)(by('demo')||by('tg-qr-btn'))?.focus();}
by('file')?.addEventListener('change',()=>{
 const file=by('file').files[0];if(!file)return;
 clear(false);
 if(file.size>100*1024*1024){by('status').textContent=W("Файл больше 100 МиБ. Попробуй экспортировать меньше чатов или сделать сводку GramJS.");return;}
 by('status').textContent=W("Считаю на твоём устройстве…");worker=new Worker('/worker.js?v=l10n1');
 worker.onmessage=({data})=>{stop();if(data.error){by('status').textContent=W(data.error);return;}set(data.report);};
 worker.onerror=()=>{stop();by('status').textContent=W("Не удалось запустить локальную обработку. Попробуй открыть сайт в обычном браузере.");};
 worker.postMessage(file);
});
by('demo')?.addEventListener('click',()=>{
 clear(false);
 const c=Wrapped.collect(true);
 const demoKinds=['pm','group','channel','other'];
 for(let i=0;i<2371;i++){const m=i%12,d=(i*13+m)%28+1,h=(i*17+m*5+(i%5)*4)%24;if(m===3&&d<5)continue;c.add(i%42,Date.UTC(2026,m,d,h),{fromMe:i%3!==0,voice:i%17===0,videoNote:i%29===0,kind:demoKinds[i%4]});}
 set(c.summary(),true);
});
by('year').addEventListener('change',paint);
by('clear').addEventListener('click',()=>clear());
by('save').addEventListener('click',()=>{
 const y=by('year').value,x=report?.years[y];if(!x)return;
 const c=document.createElement('canvas');c.width=1080;c.height=1350;
 const g=c.getContext('2d');g.fillStyle='#111623';g.fillRect(0,0,1080,1350);
 g.fillStyle='#f4cb6d';g.font='28px monospace';g.fillText('YUKINO / TELEGRAM WRAPPED',76,106);
 g.fillStyle='#f9f0d7';g.font='138px Georgia';g.fillText(y,72,276);
 g.fillStyle='#a8def4';g.font='118px Georgia';g.fillText(num(x.total),72,478,936);
 g.fillStyle='#b4bed0';g.font='33px system-ui';g.fillText(W("сообщений в истории"),76,535);
 const peak=Math.max(...x.months);
 for(let i=0;i<12;i++){const h=Math.round(x.months[i]/peak*239);g.fillStyle=i===x.months.indexOf(peak)?'#f4cb6d':'#a8def4';g.fillRect(77+i*77,860-h,51,Math.max(h,1));}
 g.fillStyle='#f9f0d7';g.font='37px system-ui';g.fillText(pick(num(x.chats)+' чатов  /  '+num(x.days)+' активных дней',num(x.chats)+' chats  /  '+num(x.days)+' active days',num(x.chats)+' 个聊天  /  '+num(x.days)+' 个活跃日'),76,978,928);
 g.fillStyle='#f9f0d7';g.font='33px system-ui';g.fillText(pick(num(x.voiceSent)+' голосовых  /  '+num(x.videoSent)+' кружков отправлено',num(x.voiceSent)+' voice messages  /  '+num(x.videoSent)+' video notes',num(x.voiceSent)+' 条语音  /  '+num(x.videoSent)+' 条圆形视频'),76,1046,928);
 g.fillStyle='#b4bed0';g.font='28px monospace';g.fillText(pick('ЛС '+num(x.sentPm)+' · группы '+num(x.sentGroups)+' · каналы '+num(x.sentChannels),'DMs '+num(x.sentPm)+' · groups '+num(x.sentGroups)+' · channels '+num(x.sentChannels),'私聊 '+num(x.sentPm)+' · 群聊 '+num(x.sentGroups)+' · 频道 '+num(x.sentChannels)),76,1108,928);
 g.fillStyle='#b4bed0';g.font='28px monospace';g.fillText(exemplar?W("ПРИМЕР"):report.partial?W("ЧАСТИЧНАЯ СВОДКА"):'wrapped.yukino.my',76,1240);
 c.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='yukino-wrapped-'+y+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');
});

document.addEventListener('wrapped:report',e=>set(Wrapped.reader(e.detail)));
