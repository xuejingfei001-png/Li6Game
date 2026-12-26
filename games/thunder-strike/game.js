'use strict';
const $=s=>document.querySelector(s), canvas=$('#game'),ctx=canvas.getContext('2d');
const pilotImage=new Image();pilotImage.src='pilot.jpg';
let W=0,H=0,dpr=1,S=1,state='ready',last=0,time=0,score=0,wave=1,kills=0,bombs=3,spawn=0,shot=0,noticeTime=0,bossDone=false,flash=0;
let bullets=[],enemies=[],hostile=[],particles=[],drops=[],stars=[],keys=new Set(),pointer=null;
let player={x:0,y:0,hp:100,inv:0},best=0;
try{best=Number(localStorage.getItem('li6-thunder-best'))||0;}catch{}
function viewSize(){
  const vv=window.visualViewport;
  return {w:Math.round(vv?vv.width:innerWidth),h:Math.round(vv?vv.height:innerHeight)};
}
function layoutScale(w,h){
  const byHeight=h/720, byWidth=w/1440;
  return Math.max(.92,Math.min(2.15,Math.min(byHeight,byWidth)));
}
function resize(){
  const size=viewSize();
  const oldW=W||size.w, oldH=H||size.h;
  W=size.w; H=size.h; S=layoutScale(W,H);
  dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr);
  canvas.style.width=W+'px'; canvas.style.height=H+'px';
  ctx.setTransform(dpr,0,0,dpr,0,0);
  player.x=player.x/oldW*W||W/2;
  player.y=player.y/oldH*H||H*.76;
  clampPlayer();
  const count=Math.round(90*Math.max(1,S));
  stars=Array.from({length:count},()=>({x:Math.random()*W,y:Math.random()*H,s:(Math.random()*2+.4)*S}));
}
addEventListener('resize',resize);
if(window.visualViewport)visualViewport.addEventListener('resize',resize);
resize();
function hud(){$('#score').textContent=score;$('#wave').textContent=String(wave).padStart(2,'0');$('#health').textContent=player.hp;$('#bomb').textContent='电磁脉冲 × '+bombs;$('#bomb').disabled=state!=='playing'||bombs===0;const boss=enemies.find(e=>e.boss);$('#bossbar').style.display=boss?'block':'none';if(boss)$('#bossbar i').style.width=100*boss.hp/boss.max+'%';}
function say(text){$('#notice').textContent=text;noticeTime=2.5;}
function reset(){score=0;wave=1;kills=0;bombs=3;spawn=.8;shot=0;time=0;bossDone=false;flash=0;bullets=[];enemies=[];hostile=[];particles=[];drops=[];player={x:W/2,y:H*.76,hp:100,inv:2};state='playing';keys.clear();pointer=null;$('#overlay').classList.add('hidden');$('#pause').textContent='暂停';say('第一波 · 防线突入');hud();}
function pause(){if(state!=='playing')return;state='paused';keys.clear();pointer=null;$('#title').textContent='任务暂停';$('#description').textContent='战机已待命，准备好后继续出击。';$('#start').textContent='继续战斗';$('#record').textContent='仅限停车时游玩 · 切换页面会自动暂停';$('#overlay').classList.remove('hidden');$('#pause').textContent='继续';hud();}
function resume(){state='playing';last=performance.now();$('#overlay').classList.add('hidden');$('#pause').textContent='暂停';hud();}
function end(){state='over';best=Math.max(best,score);try{localStorage.setItem('li6-thunder-best',best);}catch{}$('#title').textContent='任务结束';$('#description').textContent=`本次得分 ${score} · 抵达第 ${wave} 波。整备战机，再次挑战防线。`;$('#start').textContent='再次出击';$('#record').textContent=`本机最高纪录 ${best} · 仅限停车时游玩`;$('#overlay').classList.remove('hidden');hud();}
$('#record').textContent=`仅限停车时游玩 · 本机最高纪录 ${best}`;
$('#start').onclick=()=>state==='paused'?resume():reset();$('#pause').onclick=()=>state==='paused'?resume():pause();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});addEventListener('blur',pause);
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase());if(e.repeat)return;if(e.key===' ')pulse();if(e.key==='Escape')state==='paused'?resume():pause();});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function canvasPoint(e){const bounds=canvas.getBoundingClientRect();return {x:e.clientX-bounds.left,y:e.clientY-bounds.top};}
canvas.addEventListener('pointerdown',e=>{if(state!=='playing'||pointer)return;const p=canvasPoint(e);pointer={id:e.pointerId,x:p.x,y:p.y};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;const p=canvasPoint(e);player.x+=p.x-pointer.x;player.y+=p.y-pointer.y;pointer.x=p.x;pointer.y=p.y;clampPlayer();});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(pointer?.id===e.pointerId)pointer=null;});
function clampPlayer(){const m=28*S;player.x=Math.max(m,Math.min(W-m,player.x));player.y=Math.max(Math.max(108,96*S),Math.min(H-48*S,player.y));}
function burst(x,y,color,n=16){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=(40+Math.random()*180)*S;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.35+Math.random()*.4,color});}}
function hurtEnemy(e,damage){if(e.hp<=0)return;e.hp-=damage;if(e.hp<=0){score+=e.boss?1500:100;burst(e.x,e.y,e.boss?'#ff7895':'#ffc57b',e.boss?60:18);kills++;if(e.boss){bossDone=true;bombs=Math.min(5,bombs+1);say('旗舰击破 · 脉冲补充');}if(kills%7===0||e.boss)drops.push({x:e.x,y:e.y});}}
function pulse(){if(state!=='playing'||bombs<=0)return;bombs--;hostile=[];flash=.45;for(const e of enemies)hurtEnemy(e,e.boss?36:100);hud();}$('#bomb').onclick=pulse;
function damage(){if(player.inv>0)return;player.hp=Math.max(0,player.hp-20);player.inv=1.4;burst(player.x,player.y,'#73f3df');if(!player.hp)end();}
function makeEnemy(boss=false){const hp=boss?100+wave*18:wave>4?3:2;const r=(boss?55:22)*S;enemies.push({x:boss?W/2:r+Math.random()*(W-r*2),y:-60*S,r,hp,max:hp,boss,phase:Math.random()*6.28,fire:boss?.7:1+Math.random(),speed:(boss?65:65+wave*9)*S});}
function update(dt){time+=dt;flash=Math.max(0,flash-dt);player.inv=Math.max(0,player.inv-dt);noticeTime-=dt;if(noticeTime<=0)$('#notice').textContent='';let dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);const norm=Math.hypot(dx,dy)||1;player.x+=dx/norm*430*S*dt;player.y+=dy/norm*430*S*dt;clampPlayer();shot-=dt;if(shot<=0){shot=.14;for(const side of [-1,1])bullets.push({x:player.x+side*12*S,y:player.y-24*S});}
const next=1+Math.floor(time/22);if(next>wave){wave=next;bossDone=false;say(wave%3===0?'警报 · 敌方旗舰接近':`第 ${wave} 波 · 敌机来袭`);}
spawn-=dt;if(wave%3===0&&!bossDone&&!enemies.some(e=>e.boss)){makeEnemy(true);}if(spawn<=0){spawn=Math.max(.32,1.15-wave*.055);if(enemies.length<20)makeEnemy();}
for(const b of bullets)b.y-=720*S*dt;
for(const e of enemies){if(e.hp<=0)continue;e.y+=e.boss?(e.y<150*S?e.speed*dt:0):e.speed*dt;e.x+=Math.sin(time*1.8+e.phase)*(e.boss?60:30)*S*dt;e.x=Math.max(e.r,Math.min(W-e.r,e.x));e.fire-=dt;if(e.fire<=0&&e.y>50*S){e.fire=e.boss?.65:Math.max(.8,2.8-wave*.12);const a=Math.atan2(player.y-e.y,player.x-e.x);for(const spread of (e.boss?[-.45,-.22,0,.22,.45]:[0]))hostile.push({x:e.x,y:e.y+20*S,vx:Math.cos(a+spread)*170*S,vy:Math.sin(a+spread)*170*S});}
for(const b of bullets){if(!b.dead&&Math.hypot(b.x-e.x,b.y-e.y)<e.r+5*S){b.dead=true;hurtEnemy(e,1);}}
if(e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<e.r+15*S){damage();if(!e.boss)e.hp=0;}}
for(const b of hostile){b.x+=b.vx*dt;b.y+=b.vy*dt;if(!b.dead&&Math.hypot(b.x-player.x,b.y-player.y)<17*S){b.dead=true;damage();}}
for(const d of drops){d.y+=95*S*dt;if(Math.hypot(d.x-player.x,d.y-player.y)<35*S){d.dead=true;player.hp=Math.min(100,player.hp+25);score+=50;burst(d.x,d.y,'#7cf6bd');}}
for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}
bullets=bullets.filter(b=>!b.dead&&b.y>-20*S);enemies=enemies.filter(e=>e.hp>0&&e.y<H+80*S);hostile=hostile.filter(b=>!b.dead&&b.y<H+20*S&&b.y>-80*S&&b.x>-20*S&&b.x<W+20*S);drops=drops.filter(d=>!d.dead&&d.y<H+30*S);particles=particles.filter(p=>p.life>0);hud();}
function plane(x,y,size,enemy=false,boss=false){if(!enemy&&pilotImage.complete&&pilotImage.naturalWidth>0){const r=30*S;ctx.save();ctx.translate(x,y);ctx.fillStyle='#69f3e3';ctx.beginPath();ctx.moveTo(-9*S,24*S);ctx.lineTo(0,44*S+Math.sin(time*35)*7*S);ctx.lineTo(9*S,24*S);ctx.fill();ctx.save();ctx.beginPath();ctx.arc(0,0,r-1,0,Math.PI*2);ctx.clip();ctx.drawImage(pilotImage,-r,-r,r*2,r*2);ctx.restore();ctx.strokeStyle='#80ffe4';ctx.lineWidth=3*S;ctx.shadowColor='#65e8ed';ctx.shadowBlur=15*S;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();ctx.restore();return;}ctx.save();ctx.translate(x,y);if(enemy)ctx.rotate(Math.PI);ctx.scale(size/25,size/25);ctx.shadowColor=enemy?'#ff5c85':'#65e8ed';ctx.shadowBlur=16;ctx.fillStyle=enemy?(boss?'#ef668e':'#b2a6d9'):'#c8f5ff';ctx.beginPath();ctx.moveTo(0,-30);ctx.lineTo(8,-5);ctx.lineTo(28,16);ctx.lineTo(26,23);ctx.lineTo(7,14);ctx.lineTo(5,29);ctx.lineTo(-5,29);ctx.lineTo(-7,14);ctx.lineTo(-26,23);ctx.lineTo(-28,16);ctx.lineTo(-8,-5);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle=enemy?'#54274e':'#147b9c';ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(5,5);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();if(!enemy){ctx.fillStyle='#69f3e3';ctx.beginPath();ctx.moveTo(-4,28);ctx.lineTo(0,40+Math.sin(time*35)*7);ctx.lineTo(4,28);ctx.fill();}ctx.restore();}
function draw(dt){ctx.fillStyle='#060e1e';ctx.fillRect(0,0,W,H);const glow=ctx.createRadialGradient(W*.55,H*.2,0,W*.55,H*.2,W*.7);glow.addColorStop(0,'#163956');glow.addColorStop(1,'#060e1e');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);for(const s of stars){if(state==='playing')s.y=(s.y+dt*(22+s.s*22))%H;ctx.globalAlpha=.25+s.s*.12;ctx.fillStyle='#b5dfff';ctx.fillRect(s.x,s.y,s.s,s.s*2);}ctx.globalAlpha=1;
const gap=110*S;ctx.strokeStyle='#21415a44';ctx.lineWidth=1;for(let x=-H;x<W+H;x+=gap){ctx.beginPath();ctx.moveTo(W/2+(x-W/2)*.4,0);ctx.lineTo(x,H);ctx.stroke();}
for(const b of bullets){ctx.fillStyle='#80ffe4';ctx.shadowColor='#5dffda';ctx.shadowBlur=12;ctx.fillRect(b.x-2*S,b.y-12*S,4*S,21*S);}ctx.shadowBlur=0;
for(const e of enemies)if(e.hp>0)plane(e.x,e.y,(e.boss?53:22)*S,true,e.boss);
for(const b of hostile){ctx.fillStyle='#ffab71';ctx.beginPath();ctx.arc(b.x,b.y,5*S,0,Math.PI*2);ctx.fill();}
for(const d of drops){ctx.strokeStyle='#78f6bb';ctx.lineWidth=2*S;ctx.strokeRect(d.x-14*S,d.y-14*S,28*S,28*S);ctx.fillStyle='#78f6bb';ctx.fillRect(d.x-8*S,d.y-3*S,16*S,6*S);ctx.fillRect(d.x-3*S,d.y-8*S,6*S,16*S);}
if(state!=='over'){ctx.globalAlpha=player.inv>0?.55+Math.sin(time*25)*.25:1;plane(player.x,player.y,25*S);ctx.globalAlpha=1;if(player.inv>0){ctx.strokeStyle='#78f9dd66';ctx.lineWidth=2*S;ctx.beginPath();ctx.arc(player.x,player.y,37*S,0,Math.PI*2);ctx.stroke();}}
for(const p of particles){ctx.globalAlpha=Math.min(1,p.life*2);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,4*S,4*S);}ctx.globalAlpha=1;if(flash>0){ctx.fillStyle=`rgba(130,255,232,${flash*.7})`;ctx.fillRect(0,0,W,H);ctx.strokeStyle='#9dfff0';ctx.lineWidth=5*S;ctx.beginPath();ctx.arc(player.x,player.y,(.45-flash)*Math.max(W,H)*3,0,Math.PI*2);ctx.stroke();}}
function frame(now){const dt=Math.min((now-last)/1000,.033);last=now;if(state==='playing')update(dt);draw(dt);requestAnimationFrame(frame);}hud();requestAnimationFrame(frame);
