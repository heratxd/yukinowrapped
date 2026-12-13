'use strict';
importScripts('stats.js');
onmessage=async ({data:file})=>{
 try {const raw=JSON.parse((await file.text()).replace(/^\uFEFF/,''));postMessage({report:Wrapped.reader(raw)});}
 catch(e){postMessage({error:e instanceof SyntaxError?'Не получилось прочитать JSON. Выбери result.json из Telegram.':String(e.message||'Не получилось прочитать файл.')});}
};
