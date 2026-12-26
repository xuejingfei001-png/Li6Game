'use strict';
const $=s=>document.querySelector(s), canvas=$('#game'), ctx=canvas.getContext('2d');
let W=0,H=0,dpr=1,S=1,state='ready',last=0,time=0,score=0,level=1,noticeTime=0,best=0;
let gems=[],rocks=[],foes=[],keys=new Set(),pointer=null;
let tank={x:0,y:0,a:-Math.PI/2,r:28};
try{best=Number(localStorage.getItem('li6-tank-gems-best'))||0;}catch{}

function viewSize(){
  const vv=window.visualViewport;
  return {w:Math.round(vv?vv.width:innerWidth),h:Math.round(vv?vv.height:innerHeight)};
}
function layoutScale(w,h){
  return Math.max(.92,Math.min(2.05,Math.min(h/720,w/1440)));
}
function resize(){
  const size=viewSize();
  const oldW=W||size.w, oldH=H||size.h;
  W=size.w; H=size.h; S=layoutScale(W,H);
  dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr);
  canvas.style.width=W+'px'; canvas.style.height=H+'px';
  ctx.setTransform(dpr,0,0,dpr,0,0);
  tank.r=28*S;
  if(state==='playing'||state==='paused'){
    tank.x=tank.x/oldW*W; tank.y=tank.y/oldH*H;
    for(const g of gems){g.x=g.x/oldW*W; g.y=g.y/oldH*H;}
    for(const r of rocks){r.x=r.x/oldW*W; r.y=r.y/oldH*H; r.r=(r.base||34)*S;}
    for(const f of foes){f.x=f.x/oldW*W; f.y=f.y/oldH*H; f.r=24*S;}
  }
  clampTank();
}
addEventListener('resize',resize);
if(window.visualViewport)visualViewport.addEventListener('resize',resize);
resize();

function hud(){
  const left=gems.filter(g=>!g.taken).length;
  const total=gems.length||8;
  $('#score').textContent=score;
  $('#level').textContent=String(level).padStart(2,'0');
  $('#gems').textContent=(total-left)+'/'+total;
}
function say(text){$('#notice').textContent=text;noticeTime=2.4;}
function playfield(){
  return {top:Math.max(96,88*S), bottom:H-Math.max(72,64*S), left:36*S, right:W-36*S};
}
function blocked(x,y,r){
  const box=playfield();
  if(x<box.left+r||x>box.right-r||y<box.top+r||y>box.bottom-r)return true;
  return rocks.some(rock=>Math.hypot(x-rock.x,y-rock.y)<r+rock.r-4*S);
}
function placeOpen(r,tries=80){
  const box=playfield();
  for(let i=0;i<tries;i++){
    const x=box.left+r+Math.random()*(box.right-box.left-r*2);
    const y=box.top+r+Math.random()*(box.bottom-box.top-r*2);
    if(!blocked(x,y,r) && Math.hypot(x-tank.x,y-tank.y)>140*S) return {x,y};
  }
  return {x:W/2,y:H/2};
}
function setupLevel(){
  rocks=[]; gems=[]; foes=[];
  tank={x:W/2,y:H*.62,a:-Math.PI/2,r:28*S};
  const rockCount=3+Math.min(5,level);
  for(let i=0;i<rockCount;i++){
    const base=28+Math.random()*16;
    const spot=placeOpen(base*S);
    rocks.push({x:spot.x,y:spot.y,r:base*S,base});
  }
  const gemCount=8+level*2;
  for(let i=0;i<gemCount;i++){
    const spot=placeOpen(16*S);
    gems.push({x:spot.x,y:spot.y,taken:false,spin:Math.random()*6.28});
  }
  const foeCount=Math.min(4,1+Math.floor(level/2));
  for(let i=0;i<foeCount;i++){
    const spot=placeOpen(24*S);
    foes.push({x:spot.x,y:spot.y,a:Math.random()*6.28,r:24*S,speed:(46+level*6)*S,turn:Math.random()<.5?-1:1});
  }
  hud();
}
function reset(){
  score=0; level=1; time=0;
  state='playing'; keys.clear(); pointer=null;
  setupLevel();
  $('#overlay').classList.add('hidden');
  $('#pause').textContent='暂停';
  say('第 1 关 · 收集宝石');
}
function nextLevel(){
  level+=1;
  setupLevel();
  say('第 '+level+' 关 · 宝石更多了');
}
function pause(){
  if(state!=='playing')return;
  state='paused'; keys.clear(); pointer=null;
  $('#title').textContent='任务暂停';
  $('#description').textContent='坦克已停下，准备好后继续收集。';
  $('#start').textContent='继续收集';
  $('#record').textContent='仅限停车时游玩 · 切换页面会自动暂停';
  $('#overlay').classList.remove('hidden');
  $('#pause').textContent='继续';
}
function resume(){
  state='playing'; last=performance.now();
  $('#overlay').classList.add('hidden');
  $('#pause').textContent='暂停';
}
function end(){
  state='over';
  best=Math.max(best,score);
  try{localStorage.setItem('li6-tank-gems-best',best);}catch{}
  $('#title').textContent='任务结束';
  $('#description').textContent='本次得分 '+score+' · 到达第 '+level+' 关。重新出发，再收一轮宝石。';
  $('#start').textContent='再收一次';
  $('#record').textContent='本机最高纪录 '+best+' · 仅限停车时游玩';
  $('#overlay').classList.remove('hidden');
  hud();
}
$('#record').textContent='仅限停车时游玩 · 本机最高纪录 '+best;
$('#start').onclick=()=>state==='paused'?resume():reset();
$('#pause').onclick=()=>state==='paused'?resume():pause();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
addEventListener('blur',pause);
addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
  keys.add(e.key.toLowerCase());
  if(e.key==='Escape')state==='paused'?resume():pause();
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));

function canvasPoint(e){
  const bounds=canvas.getBoundingClientRect();
  return {x:e.clientX-bounds.left,y:e.clientY-bounds.top};
}
canvas.addEventListener('pointerdown',e=>{
  if(state!=='playing'||pointer)return;
  const p=canvasPoint(e);
  pointer={id:e.pointerId,x:p.x,y:p.y};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  const p=canvasPoint(e);
  pointer.x=p.x; pointer.y=p.y;
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  canvas.addEventListener(type,e=>{if(pointer?.id===e.pointerId)pointer=null;});
}
function clampTank(){
  const box=playfield();
  tank.x=Math.max(box.left+tank.r,Math.min(box.right-tank.r,tank.x));
  tank.y=Math.max(box.top+tank.r,Math.min(box.bottom-tank.r,tank.y));
}
function tryMove(obj,nx,ny){
  if(!blocked(nx,obj.y,obj.r))obj.x=nx;
  if(!blocked(obj.x,ny,obj.r))obj.y=ny;
}
function steer(dt){
  let dx=0, dy=0;
  if(pointer){
    dx=pointer.x-tank.x; dy=pointer.y-tank.y;
    if(Math.hypot(dx,dy)<18*S){dx=0; dy=0;}
  }else{
    dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
    dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
  }
  const mag=Math.hypot(dx,dy);
  if(!mag)return;
  const speed=210*S;
  const step=Math.min(speed*dt, pointer?mag:speed*dt);
  const nx=tank.x+dx/mag*step;
  const ny=tank.y+dy/mag*step;
  tank.a=Math.atan2(dy,dx);
  tryMove(tank,nx,ny);
  clampTank();
}
function update(dt){
  time+=dt;
  noticeTime-=dt;
  if(noticeTime<=0)$('#notice').textContent='';
  steer(dt);
  for(const g of gems){
    if(g.taken)continue;
    g.spin+=dt*3;
    if(Math.hypot(g.x-tank.x,g.y-tank.y)<tank.r+16*S){
      g.taken=true;
      score+=100;
      hud();
    }
  }
  if(gems.length && gems.every(g=>g.taken)) nextLevel();
  for(const f of foes){
    f.a+=f.turn*dt*.7;
    const nx=f.x+Math.cos(f.a)*f.speed*dt;
    const ny=f.y+Math.sin(f.a)*f.speed*dt;
    if(blocked(nx,f.y,f.r)||blocked(f.x,ny,f.r)){f.a+=Math.PI*.6; f.turn*=-1;}
    else {f.x=nx; f.y=ny;}
    if(Math.hypot(f.x-tank.x,f.y-tank.y)<f.r+tank.r-6*S){end(); return;}
  }
  hud();
}
function drawTank(x,y,angle,body,cabin,scale){
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.scale(scale,scale);
  ctx.fillStyle='#1c2418';
  ctx.fillRect(-26,-22,52,12);
  ctx.fillRect(-26,10,52,12);
  ctx.fillStyle=body;
  ctx.beginPath();
  ctx.roundRect(-22,-16,44,32,8);
  ctx.fill();
  ctx.fillStyle=cabin;
  ctx.beginPath();
  ctx.arc(2,0,11,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#d7e7c4';
  ctx.fillRect(8,-3,26,6);
  ctx.restore();
}
function draw(){
  ctx.fillStyle='#1a2c16';
  ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#21381c';
  for(let x=0;x<W;x+=48*S){
    for(let y=0;y<H;y+=48*S){
      if(((x+y)/(48*S))%2===0) ctx.fillRect(x,y,48*S,48*S);
    }
  }
  for(const rock of rocks){
    ctx.fillStyle='#5d6b52';
    ctx.beginPath();
    ctx.ellipse(rock.x,rock.y,rock.r,rock.r*.78,0,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle='#7d8d6c';
    ctx.beginPath();
    ctx.ellipse(rock.x-rock.r*.2,rock.y-rock.r*.15,rock.r*.35,rock.r*.22,0,0,Math.PI*2);
    ctx.fill();
  }
  for(const g of gems){
    if(g.taken)continue;
    ctx.save();
    ctx.translate(g.x,g.y);
    ctx.rotate(g.spin);
    ctx.fillStyle='#7dffcf';
    ctx.shadowColor='#7dffcf';
    ctx.shadowBlur=16;
    ctx.beginPath();
    ctx.moveTo(0,-14*S);
    ctx.lineTo(11*S,0);
    ctx.lineTo(0,14*S);
    ctx.lineTo(-11*S,0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for(const f of foes) drawTank(f.x,f.y,f.a,'#c45b4a','#8d342c',S);
  if(state!=='over') drawTank(tank.x,tank.y,tank.a,'#d6f28a','#6f9a3a',S);
  if(pointer && state==='playing'){
    ctx.strokeStyle='#ffe08aaa';
    ctx.lineWidth=3;
    ctx.beginPath();
    ctx.arc(pointer.x,pointer.y,16*S,0,Math.PI*2);
    ctx.stroke();
  }
}
function frame(now){
  const dt=Math.min((now-last)/1000,.033);
  last=now;
  if(state==='playing')update(dt);
  draw();
  requestAnimationFrame(frame);
}
hud();
requestAnimationFrame(frame);
