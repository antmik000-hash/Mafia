const http=require('http'),fs=require('fs'),crypto=require('crypto'),{Room}=require('./game');
const TOKEN=process.env.BOT_TOKEN,DEV=process.env.DEV==='1';
const rooms=new Map(),sessions=new Map(),streams=new Map();
function auth(b){if(TOKEN){const q=new URLSearchParams(b.initData||''),hash=q.get('hash')||'';q.delete('hash');
  const data=[...q].map(([k,v])=>k+'='+v).sort().join('\n');
  const key=crypto.createHmac('sha256','WebAppData').update(TOKEN).digest();
  const sig=crypto.createHmac('sha256',key).update(data).digest('hex');
  if(sig.length!==hash.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(hash))||Date.now()/1000-q.get('auth_date')>86400)throw Error('Откройте игру через Telegram');
  const u=JSON.parse(q.get('user'));return{id:'tg'+u.id,name:u.first_name.slice(0,16)}}
 if(!DEV)throw Error('Не задан BOT_TOKEN');return{id:'g'+crypto.randomUUID(),name:String(b.name||'Гость').slice(0,16)}}
const push=r=>r.players.forEach(p=>streams.get(p.id)?.write(`data: ${JSON.stringify(r.view(p.id))}\n\n`));
function command(u,b){let r=rooms.get(u.room);
 if(b.type==='create'||b.type==='join'){if(r&&r.phase!=='lobby'&&r.phase!=='end')throw Error('Вы уже в игре');
  let next;if(b.type==='create'){let c;do c=String(crypto.randomInt(10000,99999));while(rooms.has(c));next=new Room(c,u.id)}else next=rooms.get(String(b.code));
  if(!next)throw Error('Комната не найдена');next.join(u.id,u.name);if(r&&r!==next){r.leave(u.id);push(r)}rooms.set(next.code,next);u.room=next.code;return push(next)}
 if(!r)throw Error('Вы не в комнате');
 if(b.type==='ready'){const p=r.get(u.id);p.ready=!p.ready}
 else if(b.type==='start')r.start(u.id);else if(b.type==='act')r.act(u.id,b.target);else if(b.type==='chat')r.message(u.id,b.text);
 else if(b.type==='leave'){if(r.phase!=='lobby'&&r.phase!=='end')throw Error('Нельзя выйти во время игры');r.phase='lobby';r.leave(u.id);u.room=null}
 push(r)}
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://x');
 if(url.pathname==='/events'){const u=sessions.get(url.searchParams.get('t'));if(!u)return res.writeHead(401).end();
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});res.write(':ok\n\n');streams.set(u.id,res);
  const r=rooms.get(u.room);if(r)push(r);req.on('close',()=>{if(streams.get(u.id)===res)streams.delete(u.id)});return}
 if(req.method==='POST'){let s='';req.on('data',d=>{s+=d;if(s.length>8000)req.destroy()});req.on('end',()=>{try{const b=JSON.parse(s);let out={};
    if(url.pathname==='/login'){const who=auth(b);let t=[...sessions].find(([,u])=>u.id===who.id)?.[0];if(!t)sessions.set(t=crypto.randomUUID(),who);out={token:t}}
    else{const u=sessions.get(b.token);if(!u)throw Error('Сессия истекла, откройте игру заново');command(u,b)}
    res.end(JSON.stringify(out))}catch(e){res.writeHead(400).end(JSON.stringify({error:e.message}))}});return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});fs.createReadStream(__dirname+'/index.html').pipe(res)});
setInterval(()=>rooms.forEach(r=>{if(r.until&&Date.now()>=r.until){r.resolve();push(r)}}),500);
setInterval(()=>streams.forEach(s=>s.write(':ping\n\n')),20000);
server.listen(process.env.PORT||3000);
