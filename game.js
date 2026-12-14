const ROLES={civ:['Мирный житель','Найдите мафию голосованием.'],mafia:['Мафия','Ночью выбирайте жертву.'],doctor:['Доктор','Ночью спасайте игрока. Одного и того же две ночи подряд нельзя.'],sheriff:['Комиссар','Ночью проверяйте игрока.'],maniac:['Маньяк','Убивайте ночью и останьтесь последним.']};
const T={night:30,day:15,vote:20};
class Room{
 constructor(code,host){this.code=code;this.host=host;this.players=[];this.phase='lobby';this.chat=[];this.acts={};this.until=0;this.round=0}
 emit(type,list=[]){this.n=(this.n||0)+1;this.event={n:this.n,type,ids:list.map(p=>p.id)}}
 get(id){return this.players.find(p=>p.id===id)}
 alive(){return this.players.filter(p=>p.alive)}
 join(id,name){const old=this.get(id);if(old){old.left=false;return}if(this.phase!=='lobby'&&this.phase!=='end')throw Error('Игра уже идёт');if(this.players.length>=20)throw Error('Комната полна');this.players.push({id,name,alive:true,ready:false,role:null,notes:[]})}
 leave(id){const p=this.get(id);if(!p)return;
  if(this.phase==='lobby'||this.phase==='end')this.players=this.players.filter(q=>q!==p);
  else{p.left=true;p.alive=false;delete this.acts[id];this.say(`${p.name} вышел из игры.`);this.win()}
  if(this.host===id)this.host=this.players.find(q=>!q.left)?.id}
 say(text){this.chat.push({sys:true,text,to:'all'});this.chat=this.chat.slice(-80)}
 start(id,test){if(id!==this.host)throw Error('Запускает только хозяин');if(this.phase!=='lobby'&&this.phase!=='end')throw Error('Уже запущено');this.players=this.players.filter(p=>!p.left);const n=this.players.filter(p=>!p.left).length;this.players.forEach(p=>{p.alive=true;p.notes=[];p.last=null});this.round=0;this.winner=null;if(test?this.players.filter(p=>!p.left).length!==2:this.players.length<4)throw Error(test?'Тест только для двоих':'Нужно минимум 4 игрока');this.test=!!test;if(this.players.some(p=>p.id!==id&&!p.ready))throw Error('Не все готовы');
  const r=Array(Math.max(1,Math.floor(n/4))).fill('mafia');r.push(...(test?['civ']:['doctor','sheriff']));if(n>=7)r.push('maniac');while(r.length<n)r.push('civ');
  for(let i=n-1;i>0;i--){const j=require('crypto').randomInt(i+1);[r[i],r[j]]=[r[j],r[i]]}
  this.players.forEach((p,i)=>p.role=r[i]);this.event=null;this.go('night')}
 go(phase){this.phase=phase;this.acts={};this.until=Date.now()+(T[phase]||0)*1000;if(phase==='night'){this.round++;this.say(`Ночь ${this.round}. Город засыпает.`)}if(phase==='day')this.say('Наступило утро. Обсуждайте.');if(phase==='vote')this.say('Голосование открыто.')}
 act(id,target){const p=this.get(id),t=this.get(target);if(!p?.alive)throw Error('Вы выбыли');
  if(this.phase==='vote'){if(target!=='skip'&&(!t?.alive||t===p))throw Error('Нельзя выбрать');this.acts[id]=target;if(this.alive().every(q=>this.acts[q.id]))this.resolve();return}
  if(this.phase!=='night'||p.role==='civ'||!t?.alive)throw Error('Действие недоступно');
  if(t===p&&p.role!=='doctor')throw Error('Нельзя выбрать себя');
  if(p.role==='mafia'&&t.role==='mafia')throw Error('Это ваш союзник');
  if(p.role==='doctor'&&p.last===target)throw Error('Вы лечили его прошлой ночью');
  if(p.role==='sheriff'){if(this.acts[id])throw Error('Проверка уже сделана');p.notes.push(`${t.name}: ${t.role==='mafia'?'мафия':'не мафия'}`)}
  this.acts[id]=target}
 top(ids){const c={};ids.forEach(x=>c[x]=(c[x]||0)+1);const s=Object.entries(c).sort((a,b)=>b[1]-a[1]);return s.length&&s[0][1]!==s[1]?.[1]?s[0][0]:null}
 resolve(){if(this.phase==='night'){const by=r=>this.alive().filter(p=>p.role===r).map(p=>this.acts[p.id]).filter(Boolean);
   const saved=by('doctor')[0];this.players.forEach(p=>{if(p.role==='doctor')p.last=this.acts[p.id]});
   const dead=[...new Set([this.top(by('mafia')),by('maniac')[0]])].filter(x=>x&&x!==saved).map(x=>this.get(x));
   dead.forEach(p=>p.alive=false);this.emit(dead.length?'kill':'safe',dead);this.say(dead.length?`Этой ночью погибли: ${dead.map(p=>p.name).join(', ')}`:'Этой ночью никто не погиб.');if(!this.win())this.go('day')}
  else if(this.phase==='day')this.go('vote');
  else if(this.phase==='vote'){const x=this.get(this.top(Object.values(this.acts)));this.emit(x?'exile':'skip',x?[x]:[]);if(x){x.alive=false;this.say(`Город изгнал игрока ${x.name}.`)}else this.say('Никто не изгнан: ничья или пропуск.');if(!this.win())this.go('night')}}
 win(){const a=this.alive();if(this.test&&a.length===2)return false;const m=a.filter(p=>p.role==='mafia').length,k=a.some(p=>p.role==='maniac');let w;
  if(!a.length)w='Ничья';else if(k&&a.length<=2)w='Победил маньяк';else if(!m&&!k)w='Победил город';else if(!k&&m>=a.length-m)w='Победила мафия';
  if(w){this.phase='end';this.until=0;this.winner=w;this.say(w)}return !!w}
 message(id,text){const p=this.get(id);text=String(text||'').trim().slice(0,200);if(!p||!text)return;let to='all';
  if(this.phase!=='lobby'&&this.phase!=='end'){if(!p.alive)to='dead';else if(this.phase==='night'){if(p.role!=='mafia')throw Error('Ночью город молчит');to='mafia'}}
  this.chat.push({name:p.name,text,to});this.chat=this.chat.slice(-80)}
 view(id){const me=this.get(id),end=this.phase==='end',maf=me?.role==='mafia';
  return{code:this.code,phase:this.phase,left:Math.max(0,Math.round((this.until-Date.now())/1000)),winner:this.winner,event:this.event,host:this.host===id,
  me:me&&{id,alive:me.alive,role:me.role,info:ROLES[me.role],notes:me.notes,choice:this.acts[id]},
  players:this.players.map(p=>({id:p.id,name:p.name,alive:p.alive,left:!!p.left,ready:p.ready,role:end||p.id===id||(maf&&p.role==='mafia')?p.role&&ROLES[p.role][0]:null,
   votes:this.phase==='vote'?Object.values(this.acts).filter(x=>x===p.id).length:maf&&this.phase==='night'?this.players.filter(q=>q.role==='mafia'&&this.acts[q.id]===p.id).length:0})),
  chat:this.chat.filter(c=>c.to==='all'||(c.to==='mafia'&&maf)||(c.to==='dead'&&(!me.alive||end)))}}
}
module.exports={Room};
