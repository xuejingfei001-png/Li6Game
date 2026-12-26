'use strict';
const $=s=>document.querySelector(s), canvas=$('#game'), ctx=canvas.getContext('2d');
let W=0,H=0,dpr=1,S=1,state='ready',last=0,time=0,score=0,stars=0,lives=3,noticeTime=0,best=0,invuln=0;
let items=[],keys=new Set(),pointer=null,spawn=0,road=0;
let car={x:0,y:0,w:46,h:78};
try{best=Number(localStorage.getItem('li6-cloud-track-best'))||0;}catch{}

function viewSize(){
  const vv=window.visualViewport;
  return {w:Math.round(vv?vv.width:innerWidth),h:Math.round(vv?vv.height:innerHeight)};
}
function layoutScale(w,h){
  return Math.max(.92,Math.min(2.2,Math.min(h/720,w/1600)));
}
function track(){
  const width=Math.min(W*.72,980*S);
  return {left:(W-width)/2,right:(W+width)/2,width};
}
function resize(){
  const size=viewSize();
  const oldW=W||size.w, oldH=H||size.h;
  W=size.w; H=size.h; S=layoutScale(W,H);
  dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr);
  canvas.style.width=W+'px'; canvas.style.height=H+'px';
  ctx.setTransform(dpr,0,0,dpr,0,0);
  car.w=46*S; car.h=78*S;
  car.x=car.x?car.x/oldW*W:W/2;
  car.y=H-Math.max(120,110*S);
  clampCar();
  for(const item of items){
    item.x=item.x/oldW*W;
    item.y=item.y/oldH*H;
    item.r=(item.base||18)*S;
  }
}
addEventListener('resize',resize);
if(window.visualViewport)visualViewport.addEventListener('resize',resize);
resize();

function hud(){
  $('#score').textContent=Math.floor(score);
  $('#stars').textContent=stars;
  $('#lives').textContent=lives;
}
function say(text){$('#notice').textContent=text;noticeTime=2.2;}
function clampCar(){
  const box=track();
  car.x=Math.max(box.left+car.w*.55,Math.min(box.right-car.w*.55,car.x));
}
function speed(){return (280+Math.min(220,time*8))*S;}
function reset(){
  score=0; stars=0; lives=3; time=0; invuln=0; spawn=0; road=0;
  items=[]; keys.clear(); pointer=null;
  car.x=W/2; car.y=H-Math.max(120,110*S);
  state='playing';
  $('#overlay').classList.add('hidden');
  $('#pause').textContent='暂停';
  hud();
  say('出发 · 收集星星');
}
function pause(){
  if(state!=='playing')return;
  state='paused'; keys.clear(); pointer=null;
  $('#title').textContent='赛道暂停';
  $('#description').textContent='赛车已停下，准备好后继续。';
  $('#start').textContent='继续游戏';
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
  best=Math.max(best,Math.floor(score));
  try{localStorage.setItem('li6-cloud-track-best',best);}catch{}
  $('#title').textContent='本次结束';
  $('#description').textContent='得分 '+Math.floor(score)+' · 收到 '+stars+' 颗星星。再跑一趟，看能不能更远。';
  $('#start').textContent='再跑一次';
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
  if(['ArrowLeft','ArrowRight','a','d','A','D',' '].includes(e.key))e.preventDefault();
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
  pointer={id:e.pointerId,x:p.x};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  pointer.x=canvasPoint(e).x;
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  canvas.addEventListener(type,e=>{if(pointer?.id===e.pointerId)pointer=null;});
}

function spawnItem(){
  const box=track();
  const star=Math.random()<.62;
  const base=star?16:22;
  const x=box.left+base*S+Math.random()*(box.width-base*S*2);
  items.push({kind:star?'star':'block',x,y:-30*S,r:base*S,base,spin:Math.random()*6});
}
function hitCar(item){
  return Math.abs(item.x-car.x)<car.w*.42+item.r && Math.abs(item.y-car.y)<car.h*.42+item.r;
}
function update(dt){
  time+=dt;
  noticeTime-=dt;
  invuln=Math.max(0,invuln-dt);
  if(noticeTime<=0)$('#notice').textContent='';
  road=(road+speed()*dt)%(80*S);
  score+=dt*18;
  let dx=0;
  if(pointer){
    const gap=pointer.x-car.x;
    dx=Math.abs(gap)<8*S?0:Math.sign(gap)*Math.min(Math.abs(gap),520*S*dt);
  }else{
    dx=((keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0))*420*S*dt;
  }
  car.x+=dx;
  clampCar();
  spawn-=dt;
  if(spawn<=0){
    spawnItem();
    if(time>18&&Math.random()<.35)spawnItem();
    spawn=Math.max(.38, .9-time*.012);
  }
  for(const item of items){
    item.y+=speed()*dt;
    item.spin+=dt*4;
    if(item.hit||item.y>H+40)continue;
    if(!hitCar(item))continue;
    item.hit=true;
    if(item.kind==='star'){
      stars+=1;
      score+=100;
      say('+100');
    }else if(invuln<=0){
      lives-=1;
      invuln=1.2;
      say(lives>0?'碰到路障了':'生命用完了');
      if(lives<=0){end();return;}
    }
  }
  items=items.filter(item=>!item.hit&&item.y<H+50);
  hud();
}
function drawCar(){
  ctx.save();
  ctx.translate(car.x,car.y);
  if(invuln>0&&Math.floor(invuln*12)%2===0)ctx.globalAlpha=.35;
  ctx.fillStyle='#10222c';
  ctx.fillRect(-car.w*.55,-car.h*.28,car.w*.18,car.h*.56);
  ctx.fillRect(car.w*.37,-car.h*.28,car.w*.18,car.h*.56);
  ctx.fillStyle='#f4fbff';
  ctx.beginPath();
  ctx.roundRect(-car.w*.38,-car.h*.48,car.w*.76,car.h*.96,10*S);
  ctx.fill();
  ctx.fillStyle='#2f7f96';
  ctx.beginPath();
  ctx.roundRect(-car.w*.26,-car.h*.18,car.w*.52,car.h*.34,8*S);
  ctx.fill();
  ctx.fillStyle='#ffe08a';
  ctx.fillRect(-car.w*.28,-car.h*.46,car.w*.18,6*S);
  ctx.fillRect(car.w*.1,-car.h*.46,car.w*.18,6*S);
  ctx.restore();
}
function draw(){
  const box=track();
  const sky=ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#17384c');
  sky.addColorStop(1,'#0b1c28');
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffffff18';
  for(let i=0;i<8;i++){
    const x=(i*W/7+time*18)%(W+80)-40;
    const y=40*S+(i%3)*36*S;
    ctx.beginPath();
    ctx.ellipse(x,y,46*S,16*S,0,0,Math.PI*2);
    ctx.fill();
  }
  ctx.fillStyle='#243844';
  ctx.fillRect(box.left,0,box.width,H);
  ctx.fillStyle='#1b2d38';
  ctx.fillRect(box.left-10*S,0,10*S,H);
  ctx.fillRect(box.right,0,10*S,H);
  ctx.strokeStyle='#d7eef6';
  ctx.lineWidth=4*S;
  ctx.setLineDash([28*S,22*S]);
  ctx.lineDashOffset=-road;
  for(const lane of [.33,.66]){
    ctx.beginPath();
    ctx.moveTo(box.left+box.width*lane,0);
    ctx.lineTo(box.left+box.width*lane,H);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for(const item of items){
    if(item.kind==='star'){
      ctx.save();
      ctx.translate(item.x,item.y);
      ctx.rotate(item.spin);
      ctx.fillStyle='#ffe08a';
      ctx.shadowColor='#ffe08a';
      ctx.shadowBlur=18;
      ctx.beginPath();
      for(let i=0;i<5;i++){
        const a=-Math.PI/2+i*Math.PI*2/5;
        const b=a+Math.PI/5;
        ctx.lineTo(Math.cos(a)*item.r,Math.sin(a)*item.r);
        ctx.lineTo(Math.cos(b)*item.r*.45,Math.sin(b)*item.r*.45);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }else{
      ctx.fillStyle='#d4654e';
      ctx.beginPath();
      ctx.roundRect(item.x-item.r,item.y-item.r*.7,item.r*2,item.r*1.4,8*S);
      ctx.fill();
      ctx.fillStyle='#ffe08a';
      ctx.fillRect(item.x-item.r*.7,item.y-3*S,item.r*1.4,6*S);
    }
  }
  if(state!=='over')drawCar();
  if(pointer&&state==='playing'){
    ctx.strokeStyle='#9be7f2aa';
    ctx.lineWidth=3;
    ctx.beginPath();
    ctx.arc(pointer.x,car.y,18*S,0,Math.PI*2);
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
