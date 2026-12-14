const assert=require('assert'),{Room}=require('./game');
for(let n=4;n<=20;n++)for(let g=0;g<200;g++){const r=new Room('1','0');for(let i=0;i<n;i++){r.join(''+i,'p'+i);r.players[i].ready=true}r.start('0');
 let k=0;while(r.phase!=='end'&&k++<500){if(r.phase!=='day')for(const p of r.alive()){const t=r.alive()[Math.random()*r.alive().length|0];if(!t)break;try{r.act(p.id,t.id)}catch{}if(r.phase==='end')break}if(r.phase!=='end')r.resolve()}
 assert.equal(r.phase,'end',`зависла при ${n}`)}
console.log('OK: 3400 партий на 4-20 игроков завершились');
